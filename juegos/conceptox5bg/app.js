/**
 * ═══════════════════════════════════════════════════════════
   CONCEPTOX5BG — AMIGOS JUGONES
   "4 Fotos 1 Palabra" Invertido y Colaborativo — Motor de Canvas 2D
   ═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    // ── Elementos del DOM: Identidad del Creador ──
    const creatorNameInput = document.getElementById('creatorNameInput');
    const creatorIgInput = document.getElementById('creatorIgInput');

    // ── Elementos del DOM: Palabra Secreta ──
    const secretWordInput = document.getElementById('secretWordInput');
    const showWordMaskCheck = document.getElementById('showWordMaskCheck');
    const categoryInput = document.getElementById('categoryInput');

    // ── Elementos del DOM: Carga Múltiple ──
    const bulkDropZone = document.getElementById('bulkDropZone');
    const bulkImagesInput = document.getElementById('bulkImagesInput');
    const bulkImagesFileInput = document.getElementById('bulkImagesFileInput');
    const bulkImagesPreview = document.getElementById('bulkImagesPreview');

    // ── Elementos del DOM: Grilla y Opciones ──
    const aspectRatioOptions = document.querySelectorAll('.format-option-card');
    const conceptoForm = document.getElementById('conceptoForm');

    // ── Elementos del DOM: Formulario ──
    const generateBtn = document.getElementById('generateBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');
    const resetBtn = document.getElementById('resetBtn');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('resultsSection');
    const cardsGrid = document.getElementById('cardsGrid');
    const downloadAllBtn = document.getElementById('downloadAllBtn');

    // ── Estado Global ──
    const state = {
        mainImage: null,
        bulkImages: [], // {file, img, label, hintNote, slotIndex}
        aspectRatio: '1:1',
        gridSize: '5x5', // Siempre 5 slots para conceptox5bg
        secretWord: '',
        showWordMask: false,
        generatedResults: []
    };

    let brandLogoImg = null;
    let brandQRImg = null;
    let brandBlackLogoImg = null;
    let slotCardData = []; // Datos de cada slot {img, label, hintNote}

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
          background: rgba(10, 15, 25, 0.88) backdrop-filter: blur(8px);
          display: flex; align-items: center; justify-content: center; padding: 20px;
          font-family: 'Outfit', sans-serif;
        `;
                document.body.appendChild(modalEl);
            }

            modalEl.innerHTML = `
        <div style="background: #151d2a; border: 1px solid rgba(255, 209, 0, 0.4);
          border-radius: 16px; padding: 28px; max-width: 420px; width: 100%;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7); color: #fff; text-align: center;">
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
            color: #ff4d4d; font-size: 13px; margin-bottom: 12px; display: none;
            font-weight: 600;
          ">❌ Contraseña incorrecta. Intento no autorizado.</div>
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

    // ── 3. FUNCIÓN: computeFiveSlotsLayout (3 arriba + 2 abajo centradas) ─────
    function computeFiveSlotsLayout(areaX, areaY, areaW, gap, cardSize) {
        const row1TotalW = cardSize * 3 + gap * 2;
        const row1StartX = areaX + Math.round((areaW - row1TotalW) / 2);
        const row2TotalW = cardSize * 2 + gap;
        const row2StartX = areaX + Math.round((areaW - row2TotalW) / 2);
        const row2Y = areaY + cardSize + gap;

        return [
            { x: row1StartX + 0 * (cardSize + gap), y: areaY, size: cardSize, num: 1 },
            { x: row1StartX + 1 * (cardSize + gap), y: areaY, size: cardSize, num: 2 },
            { x: row1StartX + 2 * (cardSize + gap), y: areaY, size: cardSize, num: 3 },
            { x: row2StartX + 0 * (cardSize + gap), y: row2Y, size: cardSize, num: 4 },
            { x: row2StartX + 1 * (cardSize + gap), y: row2Y, size: cardSize, num: 5 }
        ];
    }

    // ── 3.1. UTILIDADES DE DIBUJO CANVAS ─────────────────────────────────────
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

    function drawCoverCell(ctx, img, dx, dy, size, cropX = 0.5, cropY = 0.5, borderRadius = 16) {
        const minSide = Math.min(img.width, img.height);
        const sSize = minSide;
        const maxOffsetX = Math.max(0, img.width - sSize);
        const maxOffsetY = Math.max(0, img.height - sSize);
        const sx = Math.round(maxOffsetX * (cropX ?? 0.5));
        const sy = Math.round(maxOffsetY * (cropY ?? 0.5));

        ctx.save();
        drawRoundRect(ctx, dx, dy, size, size, borderRadius);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sSize, sSize, dx, dy, size, size);
        ctx.restore();
    }

    // ── 4. MANEJO DE CARGA MÚLTIPLE DE IMÁGENES ───────────────────────────────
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

    // Event listeners para carga múltiple de imágenes
    if (bulkDropZone) {
        bulkDropZone.addEventListener('click', (e) => {
            if (e.target && e.target.tagName === 'INPUT') return;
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
        if (!files || files.length === 0) return;
        const validFiles = Array.from(files).filter(file => file && ((file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|svg|bmp|avif)$/i.test(file.name || '')));
        handleBulkFilesArray(validFiles);
    }

    async function handleBulkFilesArray(files) {
        if (!files || files.length === 0) return;

        const maxFiles = 5;
        const availableSlots = maxFiles - state.bulkImages.length;
        if (availableSlots <= 0) {
            alert('Has alcanzado el límite máximo de 5 imágenes.');
            return;
        }

        const filesToProcess = files.slice(0, availableSlots);

        for (let i = 0; i < filesToProcess.length; i++) {
            const file = filesToProcess[i];
            try {
                const dataURL = await readFileAsDataURL(file);
                const img = await loadImageFromURL(dataURL);
                if (img) {
                    const rawName = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").replace(/-/g, " ");
                    const label = rawName.charAt(0).toUpperCase() + rawName.slice(1);
                    const cropX = 0.22 + Math.random() * 0.36;
                    const cropY = 0.22 + Math.random() * 0.36;

                    state.bulkImages.push({
                        file,
                        img,
                        dataURL,
                        label,
                        hintNote: '',
                        cropX,
                        cropY,
                        slotIndex: state.bulkImages.length
                    });
                }
            } catch (err) {
                console.error('Error al cargar imagen en Concepto x5:', file.name, err);
            }
        }

        renderBulkImagesPreview();
        updateGenerateBtnState();

        if (bulkImagesFileInput) bulkImagesFileInput.value = '';
        if (bulkImagesInput) bulkImagesInput.value = '';
    }

    function renderBulkImagesPreview() {
        if (!bulkImagesPreview) return;

        if (state.bulkImages.length === 0) {
            bulkImagesPreview.classList.add('hidden');
            bulkImagesPreview.innerHTML = '';
            return;
        }

        bulkImagesPreview.classList.remove('hidden');
        bulkImagesPreview.innerHTML = '';

        // Asegurar índices correctos en los slots
        state.bulkImages.forEach((imgData, idx) => {
            imgData.slotIndex = idx;
        });

        state.bulkImages.forEach((imageData, index) => {
            const div = document.createElement('div');
            div.className = 'preview-step-card';
            div.style.cssText = `
                background: rgba(15, 23, 42, 0.7);
                border: 1px solid rgba(255, 209, 0, 0.35);
                border-radius: 10px;
                padding: 10px 14px;
                margin: 8px 0;
                color: #ffffff;
                font-size: 0.85rem;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
            `;

            div.innerHTML = `
                <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                    <span style="background:rgba(255,209,0,0.15);color:#ffd100;font-weight:800;padding:3px 8px;border-radius:6px;font-size:0.75rem;border:1px solid rgba(255,209,0,0.4);white-space:nowrap;">Pista ${index + 1}</span>
                    <img src="${imageData.img ? imageData.img.src : (imageData.dataURL || '')}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,0.2);flex-shrink:0;">
                    <div style="min-width:0;flex:1;">
                        <input type="text" class="form-control concept-pista-label" data-index="${index}" value="${imageData.label || `Pista ${index + 1}`}" placeholder="Nombre o pista" style="padding:6px 10px;font-size:0.85rem;background:rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.15);border-radius:6px;color:#fff;width:100%;">
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    <button type="button" class="btn-secondary re-encuadrar-btn" data-index="${index}" style="padding:6px 12px;font-size:0.78rem;cursor:pointer;border-radius:6px;">🎯 Re-encuadrar</button>
                    <button type="button" class="btn-secondary remove-image-btn" data-index="${index}" style="padding:6px 10px;font-size:0.78rem;cursor:pointer;border-radius:6px;background:rgba(239,68,68,0.2);border-color:rgba(239,68,68,0.4);color:#fca5a5;">✕</button>
                </div>
            `;

            bulkImagesPreview.appendChild(div);
        });

        // Event listeners para editar etiquetas
        const labelInputs = bulkImagesPreview.querySelectorAll('.concept-pista-label');
        labelInputs.forEach(input => {
            input.addEventListener('input', (e) => {
                const idx = parseInt(e.target.dataset.index);
                if (state.bulkImages[idx]) {
                    state.bulkImages[idx].label = e.target.value.trim();
                }
            });
        });

        // Event listeners para re-encuadrar
        const reEncuadrarBtns = bulkImagesPreview.querySelectorAll('.re-encuadrar-btn');
        reEncuadrarBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index);
                if (state.bulkImages[idx]) {
                    state.bulkImages[idx].cropX = 0.22 + Math.random() * 0.36;
                    state.bulkImages[idx].cropY = 0.22 + Math.random() * 0.36;
                    btn.textContent = '✓ Re-encuadrado';
                    setTimeout(() => { btn.textContent = '🎯 Re-encuadrar'; }, 1200);
                }
            });
        });

        // Event listeners para quitar
        const removeBtns = bulkImagesPreview.querySelectorAll('.remove-image-btn');
        removeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index);
                state.bulkImages.splice(idx, 1);
                renderBulkImagesPreview();
                updateGenerateBtnState();
            });
        });

        updateGenerateBtnState();
    }

    // ── 5. ACTUALIZAR ESTADO DE BOTÓN GENERAR ────────────────────────────────
    function updateGenerateBtnState() {
        const hasCreatorName = creatorNameInput && creatorNameInput.value.trim().length > 0;
        const hasCreatorIg = creatorIgInput && creatorIgInput.value.trim().length > 0;
        const hasSecretWord = secretWordInput && secretWordInput.value.trim().length > 0;
        const hasEnoughImages = state.bulkImages.length >= 5; // Siempre 5 slots

        if (generateBtn) {
            if (hasCreatorName && hasCreatorIg && hasSecretWord && hasEnoughImages) {
                generateBtn.disabled = false;
                generateBtn.classList.remove('disabled');
            } else {
                generateBtn.disabled = true;
                generateBtn.classList.add('disabled');
            }
        }
    }

    // Event listeners for aspect ratio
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
    if (secretWordInput) {
        secretWordInput.addEventListener('input', updateGenerateBtnState);
    }

    // ── 6. MANEJADOR PRINCIPAL DE GENERACIÓN ─────────────────────────────────
    async function handleGenerate() {
        const cName = creatorNameInput ? creatorNameInput.value.trim() : '';
        const cIg = creatorIgInput ? creatorIgInput.value.trim() : '';
        const secretWord = secretWordInput ? secretWordInput.value.trim() : '';
        const categoryVal = categoryInput ? categoryInput.value.trim() : '';

        // Verificación de nombres protegidos
        const isAuthorized = await checkProtectedNameAccess(cName, cIg);
        if (!isAuthorized) return;

        // Carga de assets de marca garantizada
        await loadBrandAssets();
        await loadBrandQR();
        await loadBrandBlackLogo();

        // Obtener valores del formulario
        const aspectRatio = state.aspectRatio;
        const isVertical = (aspectRatio === '9:16');

        // Determinar dimensiones del canvas
        const canvasW = isVertical ? 1080 : 1000;
        const canvasH = isVertical ? 1920 : 1000;

        // Mostrar loader
        loader.classList.remove('hidden');
        resultsSection.classList.add('hidden');
        cardsGrid.innerHTML = '';

        // Definir dimensiones de la grilla de 5 slots (3 arriba + 2 abajo)
        const HEADER_H = isVertical ? 210 : 110;
        const cardSize = isVertical ? 310 : 210;
        const gap = isVertical ? 20 : 14;
        const areaY = isVertical ? (categoryVal ? 290 : 235) : (categoryVal ? 175 : 130);
        const tilesAreaY = isVertical ? (categoryVal ? 1040 : 970) : (categoryVal ? 655 : 615);

        // Layout de 5 slots calculados y centrados
        const slotsLayout = computeFiveSlotsLayout(0, areaY, canvasW, gap, cardSize);

        // Calcular pistas de letras aleatorias
        const cleanRawWord = secretWord.trim().toUpperCase();
        const rawWordsList = cleanRawWord.split(/\s+/).filter(Boolean);
        const totalLettersCount = rawWordsList.reduce((acc, w) => acc + w.length, 0);

        const letterIndicesList = [];
        for (let i = 0; i < totalLettersCount; i++) {
            letterIndicesList.push(i);
        }
        for (let i = letterIndicesList.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [letterIndicesList[i], letterIndicesList[j]] = [letterIndicesList[j], letterIndicesList[i]];
        }

        // Pista Tarjeta 3: 2 letras aleatorias
        const clue3Count = Math.min(2, Math.max(1, totalLettersCount - 1));
        const revealedSet1 = new Set(letterIndicesList.slice(0, clue3Count));

        // Pista Tarjeta 4: 2 letras aleatorias más (4 en total)
        const clue4Count = Math.min(4, Math.max(clue3Count, totalLettersCount - 1));
        const revealedSet2 = new Set(letterIndicesList.slice(0, clue4Count));

        function renderConceptoCard({ isSolucion = false, tilesOptions = {} } = {}) {
            const canvas = document.createElement('canvas');
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = isSolucion ? '#0a0d1e' : '#0c071a';
            ctx.fillRect(0, 0, canvasW, canvasH);

            ctx.save();
            ctx.fillStyle = isSolucion ? 'rgba(0, 194, 168, 0.15)' : 'rgba(255, 209, 0, 0.12)';
            ctx.beginPath();
            ctx.arc(isVertical ? 920 : 860, isVertical ? 260 : 140, isVertical ? 360 : 280, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = isSolucion ? 'rgba(255, 209, 0, 0.15)' : 'rgba(0, 194, 168, 0.1)';
            ctx.beginPath();
            ctx.arc(isVertical ? 160 : 120, isVertical ? 1600 : 820, isVertical ? 380 : 260, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawConceptoHeader(ctx, canvasW, HEADER_H, isSolucion);

            if (categoryVal) {
                drawCategoryBadge(ctx, canvasW, isVertical ? 225 : 122, categoryVal, isVertical);
            }

            for (let i = 0; i < 5; i++) {
                const slotData = state.bulkImages[i];
                const slotInfo = slotsLayout[i];
                const cropX = slotData ? slotData.cropX : 0.5;
                const cropY = slotData ? slotData.cropY : 0.5;

                ctx.save();
                ctx.shadowColor = isSolucion ? 'rgba(0, 194, 168, 0.4)' : 'rgba(0, 0, 0, 0.65)';
                ctx.shadowBlur = isSolucion ? 16 : 14;
                ctx.shadowOffsetY = 4;

                if (slotData && slotData.img && slotData.img.complete) {
                    drawCoverCell(ctx, slotData.img, slotInfo.x, slotInfo.y, slotInfo.size, cropX, cropY, isVertical ? 18 : 14);
                    ctx.restore();

                    ctx.save();
                    ctx.strokeStyle = isSolucion ? '#00c2a8' : 'rgba(255, 209, 0, 0.85)';
                    ctx.lineWidth = isVertical ? 3 : 2.5;
                    drawRoundRect(ctx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    ctx.stroke();
                    ctx.restore();

                    if (false && isSolucion && slotData.label && slotData.label.trim()) {
                        const labelText = slotData.label.trim().toUpperCase();
                        ctx.save();
                        ctx.font = `bold ${isVertical ? 16 : 12}px "Outfit", sans-serif`;
                        const labelW = Math.min(slotInfo.size - 12, ctx.measureText(labelText).width + 16);
                        const labelH = isVertical ? 26 : 20;
                        const labelX = slotInfo.x + (slotInfo.size - labelW) / 2;
                        const labelY = slotInfo.y + slotInfo.size - labelH - 6;

                        ctx.fillStyle = 'rgba(10, 4, 20, 0.9)';
                        drawRoundRect(ctx, labelX, labelY, labelW, labelH, 6);
                        ctx.fill();

                        ctx.strokeStyle = '#ffd100';
                        ctx.lineWidth = 1;
                        ctx.stroke();

                        ctx.fillStyle = '#ffd100';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(labelText, slotInfo.x + slotInfo.size / 2, labelY + labelH / 2);
                        ctx.restore();
                    }
                } else {
                    ctx.fillStyle = isSolucion ? 'rgba(0, 194, 168, 0.08)' : 'rgba(255, 209, 0, 0.06)';
                    drawRoundRect(ctx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    ctx.fill();
                    ctx.restore();

                    ctx.save();
                    ctx.strokeStyle = isSolucion ? 'rgba(0, 194, 168, 0.4)' : 'rgba(255, 209, 0, 0.35)';
                    ctx.lineWidth = 2;
                    drawRoundRect(ctx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    ctx.stroke();
                    ctx.restore();
                }

                const badgeRadius = isVertical ? 18 : 14;
                const badgeCenterX = slotInfo.x + badgeRadius + 8;
                const badgeCenterY = slotInfo.y + badgeRadius + 8;

                ctx.save();
                ctx.fillStyle = 'rgba(10, 4, 20, 0.88)';
                ctx.beginPath();
                ctx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = isSolucion ? '#00c2a8' : '#ffd100';
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = isSolucion ? '#00c2a8' : '#ffd100';
                ctx.font = `900 ${isVertical ? 18 : 14}px "Outfit", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(i + 1, badgeCenterX, badgeCenterY + 1);
                ctx.restore();
            }

            if (showWordMaskCheck && showWordMaskCheck.checked && secretWord) {
                drawLetterTiles(ctx, secretWord, isSolucion, tilesAreaY, canvasW, isVertical, tilesOptions);
            } else if (!isSolucion) {
                ctx.save();
                ctx.fillStyle = '#ffd100';
                ctx.font = `900 ${isVertical ? 32 : 24}px "Outfit", sans-serif`;
                ctx.textAlign = 'center';
                ctx.shadowColor = 'rgba(255, 209, 0, 0.6)';
                ctx.shadowBlur = 12;
                ctx.fillText('❓ ADIVINA EL CONCEPTO OCULTO', canvasW / 2, tilesAreaY + 20);
                ctx.restore();
            } else if (secretWord) {
                drawLetterTiles(ctx, secretWord, true, tilesAreaY, canvasW, isVertical, tilesOptions);
            }

            drawCreatorBadge(ctx, canvasW, canvasH, aspectRatio);
            drawCardFooter(ctx, canvasW, canvasH, aspectRatio);

            return canvas.toDataURL('image/png');
        }

        // 1. Tarjeta 1: Todas las casillas juntas sin espacios
        const reto1Url = renderConceptoCard({
            isSolucion: false,
            tilesOptions: { joinWords: true, customSubtitle: `¿CUÁL ES EL CONCEPTO? • ${totalLettersCount} LETRAS` }
        });

        // 2. Tarjeta 2: Mismas casillas pero con espacios que separan las palabras
        const reto2Url = renderConceptoCard({
            isSolucion: false,
            tilesOptions: { joinWords: false, customSubtitle: `¿CUÁL ES EL CONCEPTO? • ${totalLettersCount} LETRAS` }
        });

        // 3. Tarjeta 3: Dos letras aleatorias reveladas
        const reto3Url = renderConceptoCard({
            isSolucion: false,
            tilesOptions: { joinWords: false, revealedIndices: revealedSet1, customSubtitle: `PISTA: 2 LETRAS REVELADAS • ${totalLettersCount} LETRAS` }
        });

        // 4. Tarjeta 4: Dos letras aleatorias más (4 en total)
        const reto4Url = renderConceptoCard({
            isSolucion: false,
            tilesOptions: { joinWords: false, revealedIndices: revealedSet2, customSubtitle: `PISTA: 4 LETRAS REVELADAS • ${totalLettersCount} LETRAS` }
        });

        // 5. Tarjeta 5: Tarjeta con la solución revelada
        const solucionUrl = renderConceptoCard({
            isSolucion: true,
            tilesOptions: { joinWords: false }
        });

        generatedCards = [
            { id: 'reto_1', title: 'Tarjeta Reto 1', sub: 'Pista 1: Sin Espacios', url: reto1Url },
            { id: 'reto_2', title: 'Tarjeta Reto 2', sub: 'Pista 2: Palabras Separadas', url: reto2Url },
            { id: 'reto_3', title: 'Tarjeta Reto 3', sub: 'Pista 3: 2 Letras Reveladas', url: reto3Url },
            { id: 'reto_4', title: 'Tarjeta Reto 4', sub: 'Pista 4: 4 Letras Reveladas', url: reto4Url },
            { id: 'solucion', title: 'Tarjeta Solución', sub: 'Solución Revelada', url: solucionUrl }
        ];

        if (false) { // Bloque legado
            const retoCanvas = document.createElement('canvas');
            retoCanvas.width = canvasW;
            retoCanvas.height = canvasH;
            const retoCtx = retoCanvas.getContext('2d');

            // Fondo Cyberpunk Dark Gradient
            retoCtx.fillStyle = '#0c071a';
            retoCtx.fillRect(0, 0, canvasW, canvasH);

            // Destellos Neón Dorados / Turquesa
            retoCtx.save();
            retoCtx.fillStyle = 'rgba(255, 209, 0, 0.12)';
            retoCtx.beginPath();
            retoCtx.arc(isVertical ? 920 : 860, isVertical ? 260 : 140, isVertical ? 360 : 280, 0, Math.PI * 2);
            retoCtx.fill();

            retoCtx.fillStyle = 'rgba(0, 194, 168, 0.1)';
            retoCtx.beginPath();
            retoCtx.arc(isVertical ? 160 : 120, isVertical ? 1600 : 820, isVertical ? 380 : 260, 0, Math.PI * 2);
            retoCtx.fill();
            retoCtx.restore();

            // Cabecera Oficial
            drawConceptoHeader(retoCtx, canvasW, HEADER_H, false);

            // Badge de Categoría
            if (categoryVal) {
                drawCategoryBadge(retoCtx, canvasW, isVertical ? 225 : 122, categoryVal, isVertical);
            }

            // Renderizar los 5 slots de imágenes en Reto
            for (let i = 0; i < 5; i++) {
                const slotData = state.bulkImages[i];
                const slotInfo = slotsLayout[i];
                const cropX = slotData ? slotData.cropX : 0.5;
                const cropY = slotData ? slotData.cropY : 0.5;

                // Sombra de la tarjeta
                retoCtx.save();
                retoCtx.shadowColor = 'rgba(0, 0, 0, 0.65)';
                retoCtx.shadowBlur = 14;
                retoCtx.shadowOffsetY = 4;

                if (slotData && slotData.img && slotData.img.complete) {
                    // Dibujar la foto con cover completo recortado
                    drawCoverCell(retoCtx, slotData.img, slotInfo.x, slotInfo.y, slotInfo.size, cropX, cropY, isVertical ? 18 : 14);
                    retoCtx.restore();

                    // Borde neón dorado
                    retoCtx.save();
                    retoCtx.strokeStyle = 'rgba(255, 209, 0, 0.85)';
                    retoCtx.lineWidth = isVertical ? 3 : 2.5;
                    drawRoundRect(retoCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    retoCtx.stroke();
                    retoCtx.restore();
                } else {
                    // Slot vacío
                    retoCtx.fillStyle = 'rgba(255, 209, 0, 0.06)';
                    drawRoundRect(retoCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    retoCtx.fill();
                    retoCtx.restore();

                    retoCtx.save();
                    retoCtx.strokeStyle = 'rgba(255, 209, 0, 0.35)';
                    retoCtx.lineWidth = 2;
                    drawRoundRect(retoCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    retoCtx.stroke();
                    retoCtx.restore();
                }

                // Insignia circular con el número de slot (1 a 5)
                const badgeRadius = isVertical ? 18 : 14;
                const badgeCenterX = slotInfo.x + badgeRadius + 8;
                const badgeCenterY = slotInfo.y + badgeRadius + 8;

                retoCtx.save();
                retoCtx.fillStyle = 'rgba(10, 4, 20, 0.88)';
                retoCtx.beginPath();
                retoCtx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
                retoCtx.fill();

                retoCtx.strokeStyle = '#ffd100';
                retoCtx.lineWidth = 2;
                retoCtx.stroke();

                retoCtx.fillStyle = '#ffd100';
                retoCtx.font = `900 ${isVertical ? 18 : 14}px "Outfit", sans-serif`;
                retoCtx.textAlign = 'center';
                retoCtx.textBaseline = 'middle';
                retoCtx.fillText(i + 1, badgeCenterX, badgeCenterY + 1);
                retoCtx.restore();
            }

            // Casillas de Letras del Reto (estilo "4 Fotos 1 Palabra")
            const tilesAreaY = isVertical ? (categoryVal ? 1040 : 970) : (categoryVal ? 655 : 615);
            if (showWordMaskCheck && showWordMaskCheck.checked && secretWord) {
                drawLetterTiles(retoCtx, secretWord, false, tilesAreaY, canvasW, isVertical);
            } else {
                retoCtx.save();
                ctx = retoCtx;
                ctx.fillStyle = '#ffd100';
                ctx.font = `900 ${isVertical ? 32 : 24}px "Outfit", sans-serif`;
                ctx.textAlign = 'center';
                ctx.shadowColor = 'rgba(255, 209, 0, 0.6)';
                ctx.shadowBlur = 12;
                ctx.fillText('❓ ADIVINA EL CONCEPTO OCULTO', canvasW / 2, tilesAreaY + 20);
                ctx.restore();
            }

            // Badge y Pie de Tarjeta
            drawCreatorBadge(retoCtx, canvasW, canvasH, aspectRatio);
            drawCardFooter(retoCtx, canvasW, canvasH, aspectRatio);

            const retoResults = retoCanvas.toDataURL('image/png');

            // ── TARJETA 2: SOLUCIÓN ───────────────────────────────────────────────
            const solucionCanvas = document.createElement('canvas');
            solucionCanvas.width = canvasW;
            solucionCanvas.height = canvasH;
            const solucionCtx = solucionCanvas.getContext('2d');

            // Fondo Cyberpunk Dark Gradient Solución
            solucionCtx.fillStyle = '#0a0d1e';
            solucionCtx.fillRect(0, 0, canvasW, canvasH);

            // Destellos Neón Resplandecientes
            solucionCtx.save();
            solucionCtx.fillStyle = 'rgba(0, 194, 168, 0.15)';
            solucionCtx.beginPath();
            solucionCtx.arc(isVertical ? 900 : 840, isVertical ? 240 : 140, isVertical ? 380 : 280, 0, Math.PI * 2);
            solucionCtx.fill();

            solucionCtx.fillStyle = 'rgba(255, 209, 0, 0.15)';
            solucionCtx.beginPath();
            solucionCtx.arc(isVertical ? 180 : 140, isVertical ? 1650 : 840, isVertical ? 380 : 260, 0, Math.PI * 2);
            solucionCtx.fill();
            solucionCtx.restore();

            // Cabecera Oficial Solución
            drawConceptoHeader(solucionCtx, canvasW, HEADER_H, true);

            // Badge de Categoría
            if (categoryVal) {
                drawCategoryBadge(solucionCtx, canvasW, isVertical ? 225 : 122, categoryVal, isVertical);
            }

            // Renderizar los 5 slots de imágenes en Solución
            for (let i = 0; i < 5; i++) {
                const slotData = state.bulkImages[i];
                const slotInfo = slotsLayout[i];
                const cropX = slotData ? slotData.cropX : 0.5;
                const cropY = slotData ? slotData.cropY : 0.5;

                solucionCtx.save();
                solucionCtx.shadowColor = 'rgba(0, 194, 168, 0.4)';
                solucionCtx.shadowBlur = 16;
                solucionCtx.shadowOffsetY = 4;

                if (slotData && slotData.img && slotData.img.complete) {
                    drawCoverCell(solucionCtx, slotData.img, slotInfo.x, slotInfo.y, slotInfo.size, cropX, cropY, isVertical ? 18 : 14);
                    solucionCtx.restore();

                    // Borde turquesa/dorado brillante
                    solucionCtx.save();
                    solucionCtx.strokeStyle = '#00c2a8';
                    solucionCtx.lineWidth = isVertical ? 3.5 : 3;
                    drawRoundRect(solucionCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    solucionCtx.stroke();
                    solucionCtx.restore();

                    // Etiqueta de la imagen si fue definida por el usuario
                    if (slotData.label && slotData.label.trim()) {
                        const labelText = slotData.label.trim().toUpperCase();
                        solucionCtx.save();
                        solucionCtx.font = `bold ${isVertical ? 16 : 12}px "Outfit", sans-serif`;
                        const labelW = Math.min(slotInfo.size - 12, solucionCtx.measureText(labelText).width + 16);
                        const labelH = isVertical ? 26 : 20;
                        const labelX = slotInfo.x + (slotInfo.size - labelW) / 2;
                        const labelY = slotInfo.y + slotInfo.size - labelH - 6;

                        solucionCtx.fillStyle = 'rgba(10, 4, 20, 0.9)';
                        drawRoundRect(solucionCtx, labelX, labelY, labelW, labelH, 6);
                        solucionCtx.fill();

                        solucionCtx.strokeStyle = '#ffd100';
                        solucionCtx.lineWidth = 1;
                        solucionCtx.stroke();

                        solucionCtx.fillStyle = '#ffd100';
                        solucionCtx.textAlign = 'center';
                        solucionCtx.textBaseline = 'middle';
                        solucionCtx.fillText(labelText, slotInfo.x + slotInfo.size / 2, labelY + labelH / 2);
                        solucionCtx.restore();
                    }
                } else {
                    solucionCtx.fillStyle = 'rgba(0, 194, 168, 0.08)';
                    drawRoundRect(solucionCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    solucionCtx.fill();
                    solucionCtx.restore();

                    solucionCtx.save();
                    solucionCtx.strokeStyle = 'rgba(0, 194, 168, 0.4)';
                    solucionCtx.lineWidth = 2;
                    drawRoundRect(solucionCtx, slotInfo.x, slotInfo.y, slotInfo.size, slotInfo.size, isVertical ? 18 : 14);
                    solucionCtx.stroke();
                    solucionCtx.restore();
                }

                // Insignia circular con el número de slot (1 a 5)
                const badgeRadius = isVertical ? 18 : 14;
                const badgeCenterX = slotInfo.x + badgeRadius + 8;
                const badgeCenterY = slotInfo.y + badgeRadius + 8;

                solucionCtx.save();
                solucionCtx.fillStyle = 'rgba(10, 4, 20, 0.88)';
                solucionCtx.beginPath();
                solucionCtx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
                solucionCtx.fill();

                solucionCtx.strokeStyle = '#00c2a8';
                solucionCtx.lineWidth = 2;
                solucionCtx.stroke();

                solucionCtx.fillStyle = '#00c2a8';
                solucionCtx.font = `900 ${isVertical ? 18 : 14}px "Outfit", sans-serif`;
                solucionCtx.textAlign = 'center';
                solucionCtx.textBaseline = 'middle';
                solucionCtx.fillText(i + 1, badgeCenterX, badgeCenterY + 1);
                solucionCtx.restore();
            }

            // Casillas de Letras de la Solución (estilo "4 Fotos 1 Palabra" RESUELTO)
            if (secretWord) {
                drawLetterTiles(solucionCtx, secretWord, true, tilesAreaY, canvasW, isVertical);
            }

            // Badge y Pie de Tarjeta
            drawCreatorBadge(solucionCtx, canvasW, canvasH, aspectRatio);
            drawCardFooter(solucionCtx, canvasW, canvasH, aspectRatio);

            // Guardar tarjeta de solución
            const solucionResults = solucionCanvas.toDataURL('image/png');
        } // Fin bloque legado

        // --- Mostrar resultados en UI ---
        loader.classList.add('hidden');
        resultsSection.classList.remove('hidden');

        // Mostrar miniaturas de las 5 tarjetas en #cardsGrid
        cardsGrid.innerHTML = generatedCards.map((c, idx) => `
      <div class="card-glass" style="padding: 20px; text-align: center;">
        <h3 style="margin: 0 0 4px 0;">${c.title}</h3>
        <span style="font-size: 0.8rem; color: #00c2a8; font-weight: 600;">${c.sub}</span>
        <img src="${c.url}" alt="${c.title}" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
        <div style="margin-top: 12px;">
          <button class="btn-download-card" data-index="${idx}">Descargar ${c.title.replace('Tarjeta ', '')}</button>
        </div>
      </div>
    `).join('');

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
                link.download = `conceptox5bg_${card.id}.png`;
                link.href = card.url;
                link.click();
            });
        });
    }

    // Función auxiliar para actualizar estado
    function updateFormState() {
        updateGenerateBtnState();
    }

    // ── 7. EVENT LISTENERS ─────────────────────────────────────────────────
    generateBtn.addEventListener('click', handleGenerate);
    regenerateBtn.addEventListener('click', () => {
        state.bulkImages.forEach(imgData => {
            imgData.cropX = 0.25 + Math.random() * 0.50;
            imgData.cropY = 0.25 + Math.random() * 0.50;
        });
        handleGenerate();
    });

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (state.bulkImages.length > 0 && !confirm('¿Estás seguro de que deseas limpiar todas las imágenes y datos del concepto?')) {
                return;
            }
            state.bulkImages = [];
            if (secretWordInput) secretWordInput.value = '';
            if (categoryInput) categoryInput.value = '';
            if (bulkImagesInput) bulkImagesInput.value = '';
            if (bulkImagesFileInput) bulkImagesFileInput.value = '';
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
                link.download = `conceptox5bg_${card.id}.png`;
                link.href = card.url;
                link.click();
            }, idx * 220);
        });
    });

    // ── 8. CABECERA CONCEPTO X5 ──────────────────────────────────────────────
    function drawConceptoHeader(ctx, canvasW, headerH, isSolucion = false) {
        const isStory = headerH > 140;
        ctx.save();

        ctx.fillStyle = 'rgba(10, 4, 20, 0.96)';
        ctx.fillRect(0, 0, canvasW, headerH);

        ctx.fillStyle = 'rgba(255, 209, 0, 0.45)';
        ctx.fillRect(0, headerH - 3, canvasW, 3);

        const mainTitle = 'CONCEPTO x5';
        const subText = isSolucion
            ? '🏆 ¡Solución Revelada! — Amigos Jugones'
            : '🧠 5 Imágenes • 1 Concepto — Amigos Jugones';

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
                ctx.beginPath();
                ctx.moveTo(rightLineStart, centerY);
                ctx.lineTo(canvasW - 35, centerY);
                ctx.stroke();
                ctx.restore();
            }

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                const aspect = brandLogoImg.naturalWidth / brandLogoImg.naturalHeight;
                let dW = logoSize, dH = logoSize;
                if (aspect > 1) { dH = Math.round(logoSize / aspect); }
                else if (aspect < 1) { dW = Math.round(logoSize * aspect); }
                const dX = logoX + Math.round((logoSize - dW) / 2);
                const dY = logoY + Math.round((logoSize - dH) / 2);

                ctx.save();
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
                ctx.shadowBlur = 20;
                ctx.drawImage(brandLogoImg, dX, dY, dW, dH);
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
            const logoSize = 100;
            const logoX = 35;
            const logoY = Math.round((headerH - logoSize) / 2);

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                const aspect = brandLogoImg.naturalWidth / brandLogoImg.naturalHeight;
                let dW = logoSize, dH = logoSize;
                if (aspect > 1) { dH = Math.round(logoSize / aspect); }
                else if (aspect < 1) { dW = Math.round(logoSize * aspect); }
                const dX = logoX + Math.round((logoSize - dW) / 2);
                const dY = logoY + Math.round((logoSize - dH) / 2);

                ctx.save();
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
                ctx.shadowBlur = 14;
                ctx.drawImage(brandLogoImg, dX, dY, dW, dH);
                ctx.restore();
            }

            const textX = logoX + logoSize + 18;
            const centerY = Math.round(headerH / 2);

            ctx.save();
            ctx.fillStyle = '#ffd100';
            ctx.font = '900 42px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
            ctx.shadowBlur = 12;
            ctx.fillText(mainTitle, textX, centerY - 5);
            ctx.restore();

            ctx.save();
            ctx.fillStyle = isSolucion ? '#f59e0b' : '#00c2a8';
            ctx.font = '700 19px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(subText, textX, centerY + 24);
            ctx.restore();
        }

        ctx.restore();
    }

    // ── 9. BADGE DE CATEGORÍA ──────────────────────────────────────────────
    function drawCategoryBadge(ctx, canvasW, badgeY, categoryLabel, isVertical = false) {
        if (!categoryLabel || !categoryLabel.trim()) return;
        const catText = `🏷️ CATEGORÍA: ${categoryLabel.trim().toUpperCase()}`;
        ctx.save();
        ctx.font = isVertical ? 'bold 24px "Outfit", sans-serif' : 'bold 18px "Outfit", sans-serif';
        const textWidth = ctx.measureText(catText).width;
        const badgeW = textWidth + (isVertical ? 48 : 34);
        const badgeH = isVertical ? 50 : 36;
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

    // ── 10. CASILLAS DE LETRAS (ESTILO "4 FOTOS 1 PALABRA") ──────────────────
    function drawLetterTiles(ctx, word, isSolucion, areaY, canvasW, isVertical, options = {}) {
        if (!word || !word.trim()) return;
        const cleanRaw = word.trim().toUpperCase();
        const originalWords = cleanRaw.split(/\s+/).filter(Boolean);
        const totalLetters = originalWords.reduce((acc, w) => acc + w.length, 0);

        const joinWords = !isSolucion && !!options.joinWords;
        const revealedIndices = options.revealedIndices || new Set();
        const customSubtitle = options.customSubtitle || null;

        // Subtítulo indicador
        ctx.save();
        ctx.textAlign = 'center';
        if (isSolucion) {
            ctx.fillStyle = '#00c2a8';
            ctx.font = isVertical ? '900 28px "Outfit", sans-serif' : '900 20px "Outfit", sans-serif';
            ctx.shadowColor = 'rgba(0, 194, 168, 0.5)';
            ctx.shadowBlur = 10;
            ctx.fillText(customSubtitle || '💡 CONCEPTO RESUELTO:', canvasW / 2, areaY);
        } else {
            ctx.fillStyle = '#ffd100';
            ctx.font = isVertical ? '900 28px "Outfit", sans-serif' : '900 20px "Outfit", sans-serif';
            ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
            ctx.shadowBlur = 10;
            ctx.fillText(customSubtitle || `¿CUÁL ES EL CONCEPTO? • ${totalLetters} LETRAS`, canvasW / 2, areaY);
        }
        ctx.restore();

        const gap = isVertical ? 10 : 8;
        const wordGap = joinWords ? gap : (isVertical ? 28 : 20);
        const tilesY = areaY + (isVertical ? 36 : 28);
        const baseTileSize = isVertical ? 72 : 56;
        const maxLineWidth = canvasW - (isVertical ? 80 : 60);

        // Si joinWords es true, tratamos todas las casillas como una sola tira unificada
        const words = joinWords ? [originalWords.join('')] : originalWords;

        // Agrupación inteligente en 1 o 2 filas para casillas amplias y legibles
        let rows = [];
        if (words.length > 1) {
            const singleLineWidth = totalLetters * baseTileSize + (totalLetters - words.length) * gap + (words.length - 1) * wordGap;
            if (totalLetters <= 7 && singleLineWidth <= maxLineWidth) {
                rows.push(words);
            } else {
                let mid = Math.ceil(words.length / 2);
                rows.push(words.slice(0, mid));
                rows.push(words.slice(mid));
            }
        } else {
            const singleWrd = words[0] || '';
            if (singleWrd.length <= 8) {
                rows.push([singleWrd]);
            } else {
                const half = Math.ceil(singleWrd.length / 2);
                rows.push([singleWrd.slice(0, half)]);
                rows.push([singleWrd.slice(half)]);
            }
        }

        let globalCharCounter = 0;
        let currY = tilesY;
        rows.forEach((rowWords) => {
            const rowLetters = rowWords.reduce((acc, w) => acc + w.length, 0);
            let tileSize = baseTileSize;
            let rowW = rowLetters * tileSize + (rowLetters - rowWords.length) * gap + (rowWords.length - 1) * wordGap;
            if (rowW > maxLineWidth) {
                tileSize = Math.floor((maxLineWidth - (rowWords.length - 1) * wordGap - (rowLetters - rowWords.length) * gap) / rowLetters);
                rowW = rowLetters * tileSize + (rowLetters - rowWords.length) * gap + (rowWords.length - 1) * wordGap;
            }

            let startX = (canvasW - rowW) / 2;
            let currX = startX;

            rowWords.forEach((wrd, wIdx) => {
                for (let i = 0; i < wrd.length; i++) {
                    const char = wrd[i];
                    const charGlobalIndex = globalCharCounter++;
                    const isRevealed = isSolucion || revealedIndices.has(charGlobalIndex);

                    ctx.save();
                    ctx.shadowColor = isSolucion ? 'rgba(255, 209, 0, 0.45)' : (isRevealed ? 'rgba(0, 194, 168, 0.5)' : 'rgba(0, 0, 0, 0.65)');
                    ctx.shadowBlur = (isSolucion || isRevealed) ? 14 : 10;
                    ctx.shadowOffsetY = 3;

                    // Fondo de la ficha
                    ctx.fillStyle = isSolucion ? 'rgba(32, 18, 55, 0.96)' : (isRevealed ? 'rgba(12, 32, 45, 0.96)' : 'rgba(18, 12, 34, 0.94)');
                    drawRoundRect(ctx, currX, currY, tileSize, tileSize, isVertical ? 12 : 10);
                    ctx.fill();

                    // Borde de la ficha
                    ctx.shadowBlur = 0;
                    ctx.strokeStyle = isSolucion ? '#ffd100' : (isRevealed ? '#00c2a8' : 'rgba(255, 209, 0, 0.75)');
                    ctx.lineWidth = isSolucion ? 3 : (isRevealed ? 2.8 : 2.5);
                    ctx.stroke();

                    if (isRevealed) {
                        ctx.fillStyle = isSolucion ? '#ffffff' : '#5eead4';
                        ctx.font = `900 ${Math.round(tileSize * 0.62)}px "Outfit", sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.shadowColor = isSolucion ? 'rgba(255, 209, 0, 0.8)' : 'rgba(0, 194, 168, 0.8)';
                        ctx.shadowBlur = 8;
                        ctx.fillText(char, currX + tileSize / 2, currY + tileSize / 2);
                    } else {
                        // Slot con guión indicador de letra prominente
                        ctx.fillStyle = '#ffd100';
                        ctx.fillRect(currX + Math.round(tileSize * 0.18), currY + Math.round(tileSize * 0.76), Math.round(tileSize * 0.64), 4);
                    }
                    ctx.restore();

                    currX += tileSize + gap;
                }
                if (wIdx < rowWords.length - 1) {
                    currX += wordGap - gap;
                }
            });

            currY += tileSize + (isVertical ? 16 : 12);
        });
    }

    // ── 11. BADGE DE CREADOR (ESTÁNDAR AMIGOS JUGONES) ───────────────────────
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

        const fontSize = isVertical ? 26 : 19;
        const badgeH = isVertical ? 54 : 40;

        ctx.save();
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        const textMetrics = ctx.measureText(creatorText);

        const qrCardW = isVertical ? 230 : 190;
        const qrCardX = isVertical ? 22 : 14;
        const qrRightX = qrCardX + qrCardW + (isVertical ? 24 : 18);
        const badgeW = Math.min(canvasW - (isVertical ? 100 : 60), textMetrics.width + 44);
        const centeredX = Math.round((canvasW - badgeW) / 2);
        const badgeX = Math.max(qrRightX, centeredX);
        const qrTopY = isVertical ? (footerY - 105) : (canvasH - 190 - 8);
        const badgeY = isVertical ? (qrTopY + 42) : (qrTopY + 34);

        ctx.shadowColor = 'rgba(255, 209, 0, 0.35)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(30, 18, 50, 0.94)';
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, isVertical ? 16 : 12);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.75)';
        ctx.lineWidth = isVertical ? 2.5 : 2;
        ctx.stroke();

        ctx.fillStyle = '#ffd100';
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(creatorText, badgeX + badgeW / 2, badgeY + badgeH / 2 + Math.round(fontSize * 0.35));
        ctx.restore();
    }

    // ── 12. PIE DE TARJETA (ESTÁNDAR AMIGOS JUGONES) ─────────────────────────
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
        ctx.fillText('🧠 Juego creado en Concepto x5 — ¡Crea los tuyos!', centerCenterX, footerY + (isVertical ? 92 : 66));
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

    // ── 10. VERIFICAR ARCHIVOS REQUERIDOS ───────────────────────────────────
    function verifyRequiredFiles() {
        const requiredFiles = [
            'assets/logoData.js',
            'assets/qrData.js',
            'assets/blackLogoData.js',
            'assets/logo.png',
            'assets/amigosjugonesymas_qr.png',
            'assets/logo_black.png'
        ];

        const missingFiles = requiredFiles.filter(file => !document.querySelector(`[src*="${file}"]`));
        if (missingFiles.length > 0) {
            console.warn(`Archivos faltantes: ${missingFiles.join(', ')}`);
        }
        return missingFiles.length === 0;
    }

    // Ejecutar verificación al cargar
    verifyRequiredFiles();
});

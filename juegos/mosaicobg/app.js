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
    const PROTECTED_NAMES = ['amigosjugonesymas', 'amigosjugones', 'black', 'jessy'];
    const PROTECTED_SECRET_PASS = 'admin123';

    function isProtectedName(str) {
        if (!str) return false;
        const clean = str.toLowerCase().trim().replace(/^@+/, '').replace(/[\s_\-\.]/g, '');
        return PROTECTED_NAMES.some(name => {
            const cleanName = name.toLowerCase().trim().replace(/^@+/, '').replace(/[\s_\-\.]/g, '');
            return clean.includes(cleanName);
        });
    }

    function getMatchedProtectedName(nameStr, igStr) {
        if (isProtectedName(nameStr)) return nameStr.trim();
        if (isProtectedName(igStr)) return igStr.trim();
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

            verifyBtn.onclick = () => {
                if (passInput.value === PROTECTED_SECRET_PASS) {
                    cleanup();
                    resolve(true);
                } else {
                    errorEl.style.display = 'block';
                    passInput.style.borderColor = '#ff4d4d';
                    passInput.value = '';
                    passInput.focus();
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
    function drawCroppedCell(ctx, img, dx, dy, size, cropX, cropY, zoomRatio) {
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
                const dataURL = await readFileAsDataURL(file);
                const img = await loadImageFromURL(dataURL);
                if (img) {
                    const rawName = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").replace(/-/g, " ");
                    const cleanAnswer = rawName.charAt(0).toUpperCase() + rawName.slice(1);
                    const cropX = 0.25 + Math.random() * 0.50;
                    const cropY = 0.25 + Math.random() * 0.50;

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
            } catch (err) {
                console.error('Error al cargar imagen:', file.name, err);
            }
        }

        renderBulkImagesPreview();
        updateGenerateBtnState();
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
        const currentCount = state.bulkImages.length;
        const isReady = currentCount >= reqCount;

        let html = `
            <div class="bulk-preview-panel">
                <div class="bulk-preview-header">
                    <span class="bulk-preview-title">🖼️ Lista de Respuestas por Casilla</span>
                    <span class="bulk-preview-counter ${isReady ? 'ready' : ''}">
                        ${currentCount} / ${reqCount} imágenes ${isReady ? '✓ Completo' : `(faltan ${reqCount - currentCount})`}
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
            const answerValue = (imageData.answer !== undefined ? imageData.answer : imageData.label || '').replace(/"/g, '"');

            html += `
                <div class="mosaic-image-row" data-id="${imageData.id}">
                    <div class="mosaic-coord-badge">${coordLabel}</div>
                    <div class="mosaic-thumb-wrap">
                        <img src="${imageData.dataURL || imageData.img.src}" class="mosaic-thumb-img" alt="${coordLabel}">
                    </div>
                    <div class="mosaic-input-wrap">
                        <label class="mosaic-input-label">Respuesta para ${coordLabel}:</label>
                        <input type="text" class="mosaic-answer-field" data-idx="${index}" placeholder="Ej. Thor / Película" value="${answerValue}">
                    </div>
                    <div class="mosaic-row-actions">
                        <button type="button" class="btn-mosaic-reencuadrar" data-idx="${index}" title="Cambiar encuadre central">🎯 Re-encuadrar</button>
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
    }

    // ── 8. ACTUALIZAR ESTADO DE BOTÓN GENERAR ────────────────────────────────
    function updateGenerateBtnState() {
        const hasCreatorName = creatorNameInput && creatorNameInput.value.trim().length > 0;
        const hasCreatorIg = creatorIgInput && creatorIgInput.value.trim().length > 0;
        const reqCount = { '3x3': 9, '4x4': 16, '5x5': 25 }[state.gridSize] || 9;
        const hasEnoughImages = state.bulkImages.length >= reqCount;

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
        const HEADER_H = isVertical ? 170 : 100;

        // Cálculo dinámico para centrado exacto de la grilla
        const maxGridW = canvasW - 120; // 960px max en ancho
        let maxGridH;
        let gridStartY;

        if (isVertical) {
            maxGridH = 1050;
            gridStartY = HEADER_H + 40;
        } else {
            maxGridH = canvasH - HEADER_H - 120;
            gridStartY = HEADER_H + Math.round((canvasH - HEADER_H - 90) / 2);
        }

        const maxGridDim = Math.min(maxGridW, maxGridH);
        const cellSize = Math.floor((maxGridDim - (sizeNum - 1) * gap) / sizeNum);
        const totalGridW = sizeNum * cellSize + (sizeNum - 1) * gap;
        const totalGridH = totalGridW;

        const gridStartX = Math.round((canvasW - totalGridW) / 2);
        if (!isVertical) {
            gridStartY = HEADER_H + Math.round((canvasH - HEADER_H - 90 - totalGridH) / 2);
        }

        // --- Tarjeta 1: Reto ---
        retoCanvas = document.createElement('canvas');
        retoCanvas.width = canvasW;
        retoCanvas.height = canvasH;
        retoCtx = retoCanvas.getContext('2d');

        // Fondo Cyberpunk Dark Gradient
        retoCtx.fillStyle = '#0c1a24';
        retoCtx.fillRect(0, 0, canvasW, canvasH);

        // Destellos Neón Turquesa
        retoCtx.save();
        retoCtx.fillStyle = 'rgba(6, 182, 212, 0.18)';
        retoCtx.beginPath();
        retoCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
        retoCtx.fill();

        retoCtx.fillStyle = 'rgba(20, 184, 166, 0.14)';
        retoCtx.beginPath();
        retoCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
        retoCtx.fill();
        retoCtx.restore();

        // ── Header Bar Superior ──
        retoCtx.fillStyle = 'rgba(12, 26, 36, 0.9)';
        retoCtx.fillRect(0, 0, canvasW, HEADER_H);

        retoCtx.fillStyle = '#14b8a6';
        retoCtx.fillRect(0, 0, canvasW, isVertical ? 8 : 6);

        // Título y Logo del Header
        if (isVertical) {
            const logoSize = 130;
            const gapX = 20;
            const subText = '🟩 Mosaico JUGÓN';

            retoCtx.font = '900 54px "Outfit", sans-serif';
            const titleW = retoCtx.measureText('MOSAICO').width;
            retoCtx.font = '700 22px "Outfit", sans-serif';
            const subW = retoCtx.measureText(subText).width;
            const textW = Math.max(titleW, subW);
            const totalUnitW = logoSize + gapX + textW;

            const startX = Math.round((canvasW - totalUnitW) / 2);
            const logoX = startX;
            const logoY = Math.round((HEADER_H - logoSize) / 2);
            const centerY = Math.round(HEADER_H / 2);

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                retoCtx.save();
                retoCtx.shadowColor = 'rgba(20, 184, 166, 0.45)';
                retoCtx.shadowBlur = 18;
                retoCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                retoCtx.restore();
            }

            const textX = logoX + logoSize + gapX;
            retoCtx.save();
            retoCtx.fillStyle = '#ffffff';
            retoCtx.shadowColor = 'rgba(20, 184, 166, 0.6)';
            retoCtx.shadowBlur = 14;
            retoCtx.fillText('MOSAICO', textX, centerY - 6);
            retoCtx.restore();

            retoCtx.save();
            retoCtx.fillStyle = '#06b6d4';
            retoCtx.font = '700 22px "Outfit", sans-serif';
            retoCtx.fillText(subText, textX, centerY + 30);
            retoCtx.restore();
        } else {
            const logoSize = 78;
            const logoX = 24;
            const logoY = (HEADER_H - logoSize) / 2;

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                retoCtx.save();
                retoCtx.shadowColor = 'rgba(20, 184, 166, 0.45)';
                retoCtx.shadowBlur = 14;
                retoCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                retoCtx.restore();
            }

            const titleX = 118;
            const titleY = HEADER_H / 2 + 8;
            retoCtx.save();
            retoCtx.fillStyle = '#ffffff';
            retoCtx.shadowColor = 'rgba(20, 184, 166, 0.6)';
            retoCtx.shadowBlur = 12;
            retoCtx.font = '900 40px "Outfit", sans-serif';
            retoCtx.fillText('MOSAICO', titleX, titleY);
            retoCtx.restore();

            retoCtx.save();
            retoCtx.fillStyle = '#06b6d4';
            retoCtx.font = '700 15px "Outfit", sans-serif';
            retoCtx.fillText('Grilla de Fragmentos Ocultos', titleX, titleY + 22);
            retoCtx.restore();

            if (challengeTitle) {
                retoCtx.save();
                retoCtx.font = '700 15px "Outfit", sans-serif';
                retoCtx.fillStyle = '#14b8a6';
                retoCtx.fillText(challengeTitle, 24, 54);
                retoCtx.restore();
            }
        }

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

        // --- Tarjeta 2: Solución ---
        const solucionCanvas = document.createElement('canvas');
        solucionCanvas.width = canvasW;
        solucionCanvas.height = canvasH;
        const solucionCtx = solucionCanvas.getContext('2d');

        // Fondo Cyberpunk Dark Gradient
        solucionCtx.fillStyle = '#0d1a28';
        solucionCtx.fillRect(0, 0, canvasW, canvasH);

        // Destellos Dorados
        solucionCtx.save();
        solucionCtx.fillStyle = 'rgba(245, 158, 11, 0.18)';
        solucionCtx.beginPath();
        solucionCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
        solucionCtx.fill();

        solucionCtx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        solucionCtx.beginPath();
        solucionCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
        solucionCtx.fill();
        solucionCtx.restore();

        // ── Header Bar Superior Solución ──
        solucionCtx.fillStyle = 'rgba(15, 30, 44, 0.9)';
        solucionCtx.fillRect(0, 0, canvasW, HEADER_H);

        solucionCtx.fillStyle = '#f59e0b';
        solucionCtx.fillRect(0, 0, canvasW, isVertical ? 8 : 6);

        if (isVertical) {
            const logoSize = 130;
            const gapX = 20;
            const subText = '🏆 SOLUCIÓN REVELADA';

            solucionCtx.font = '900 54px "Outfit", sans-serif';
            const titleW = solucionCtx.measureText('MOSAICO BG').width;
            solucionCtx.font = '700 22px "Outfit", sans-serif';
            const subW = solucionCtx.measureText(subText).width;
            const textW = Math.max(titleW, subW);
            const totalUnitW = logoSize + gapX + textW;

            const startX = Math.round((canvasW - totalUnitW) / 2);
            const logoX = startX;
            const logoY = Math.round((HEADER_H - logoSize) / 2);
            const centerY = Math.round(HEADER_H / 2);

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                solucionCtx.save();
                solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.45)';
                solucionCtx.shadowBlur = 18;
                solucionCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                solucionCtx.restore();
            }

            const textX = logoX + logoSize + gapX;
            solucionCtx.save();
            const aTitleGrad = solucionCtx.createLinearGradient(textX, 0, textX + titleW, 0);
            aTitleGrad.addColorStop(0, '#ffffff');
            aTitleGrad.addColorStop(0.5, '#f59e0b');
            aTitleGrad.addColorStop(1, '#ec4899');

            solucionCtx.fillStyle = aTitleGrad;
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            solucionCtx.shadowBlur = 14;
            solucionCtx.fillText('MOSAICO BG', textX, centerY - 6);
            solucionCtx.restore();

            solucionCtx.save();
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '700 22px "Outfit", sans-serif';
            solucionCtx.fillText(subText, textX, centerY + 30);
            solucionCtx.restore();
        } else {
            const logoSize = 78;
            const logoX = 24;
            const logoY = (HEADER_H - logoSize) / 2;

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                solucionCtx.save();
                solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.45)';
                solucionCtx.shadowBlur = 14;
                solucionCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                solucionCtx.restore();
            }

            const titleX = 118;
            const titleY = HEADER_H / 2 + 8;
            solucionCtx.save();
            const aTitleGrad = solucionCtx.createLinearGradient(titleX, 0, titleX + 320, 0);
            aTitleGrad.addColorStop(0, '#ffffff');
            aTitleGrad.addColorStop(0.5, '#f59e0b');
            aTitleGrad.addColorStop(1, '#ec4899');

            solucionCtx.fillStyle = aTitleGrad;
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            solucionCtx.shadowBlur = 12;
            solucionCtx.font = '900 40px "Outfit", sans-serif';
            solucionCtx.fillText('MOSAICO BG', titleX, titleY);
            solucionCtx.restore();

            solucionCtx.save();
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '700 15px "Outfit", sans-serif';
            solucionCtx.fillText('🏆 Solución Revelada', titleX, titleY + 22);
            solucionCtx.restore();

            if (challengeTitle) {
                solucionCtx.save();
                solucionCtx.font = '700 15px "Outfit", sans-serif';
                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.fillText(challengeTitle, 24, 54);
                solucionCtx.restore();
            }
        }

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

        // Mostrar miniaturas de ambas tarjetas en #cardsGrid
        lastRetoDataUrl = retoResults;
        lastSolucionDataUrl = solucionResults;
        cardsGrid.innerHTML = `
      <div class="card-glass" style="padding: 20px; text-align: center;">
        <h3>Tarjeta Reto</h3>
        <img src="${retoResults}" alt="Tarjeta Mosaico Reto" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
        <div style="margin-top: 12px;">
          <button class="btn-download-card" data-type="reto">Descargar Reto</button>
        </div>
      </div>
      <div class="card-glass" style="padding: 20px; text-align: center;">
        <h3>Tarjeta Solución</h3>
        <img src="${solucionResults}" alt="Tarjeta Mosaico Solución" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
        <div style="margin-top: 12px;">
          <button class="btn-download-card" data-type="solucion">Descargar Solución</button>
        </div>
      </div>
    `;

        // Agregar event listeners a los botones de descarga
        setupDownloadButtons();

        // Marcar regenerateBtn visible
        generateBtn.classList.add('hidden');
        regenerateBtn.classList.remove('hidden');
        regenerateBtn.disabled = false;
    }

    let lastRetoDataUrl = '';
    let lastSolucionDataUrl = '';

    function setupDownloadButtons() {
        const downloadButtons = document.querySelectorAll('.btn-download-card');
        downloadButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.dataset.type;
                const link = document.createElement('a');
                link.download = `mosaicobg_${type}.png`;
                link.href = type === 'reto' ? lastRetoDataUrl : lastSolucionDataUrl;
                link.click();
            });
        });
    }

    // ── Funciones auxiliares de pie de tarjeta de marca y creador ──
    function drawCreatorBadge(ctx, canvasW, canvasH, aspectRatio = '1:1') {
        const isV = aspectRatio === '9:16';
        const badgeH = isV ? 70 : 45;
        const badgeY = isV ? canvasH - 40 : canvasH - badgeH - 20;

        ctx.save();
        ctx.fillStyle = 'rgba(20, 184, 166, 0.85)';
        ctx.fillRect(20, badgeY, 210, badgeH);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(24, badgeY + 4, 202, badgeH - 8);

        ctx.fillStyle = '#ffffff';
        ctx.font = isV ? '700 13px "Outfit", sans-serif' : '700 11px "Outfit", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Creado por:', 28, badgeY + (isV ? 22 : 18));

        const creatorName = creatorNameInput ? creatorNameInput.value.trim() : 'Anónimo';
        const creatorIg = creatorIgInput ? creatorIgInput.value.trim() : '';
        const dispText = creatorIg || creatorName;
        ctx.font = isV ? '800 15px "Outfit", sans-serif' : '800 13px "Outfit", sans-serif';
        ctx.fillText(dispText.slice(0, 20), 28, badgeY + (isV ? 48 : 36));
        ctx.restore();
    }

    function drawCardFooter(ctx, canvasW = 1000, canvasH = 1000, aspectRatio = '1:1') {
        const isV = aspectRatio === '9:16';
        const FOOTER_H = isV ? 120 : 80;

        ctx.save();
        ctx.fillStyle = 'rgba(12, 26, 36, 0.95)';
        ctx.fillRect(0, canvasH - FOOTER_H, canvasW, FOOTER_H);

        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(0, canvasH - FOOTER_H, canvasW, 2);

        if (brandQRImg && brandQRImg.complete && brandQRImg.naturalWidth > 0) {
            const qrX = 20;
            const qrY = canvasH - FOOTER_H + 15;
            const qrSize = isV ? 45 : 35;
            ctx.shadowColor = 'rgba(20, 184, 166, 0.45)';
            ctx.shadowBlur = 10;
            ctx.drawImage(brandQRImg, qrX, qrY, qrSize, qrSize);
        }

        ctx.fillStyle = '#14b8a6';
        ctx.font = isV ? '700 15px "Outfit", sans-serif' : '700 13px "Outfit", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('AMIGOS JUGONES', 75, canvasH - FOOTER_H + (isV ? 35 : 25));

        ctx.fillStyle = '#94a3b8';
        ctx.font = isV ? '500 12px "Outfit", sans-serif' : '500 10px "Outfit", sans-serif';
        ctx.fillText('MosaicoBG — Grilla de Fragmentos Ocultos', 75, canvasH - FOOTER_H + (isV ? 58 : 45));

        if (brandBlackLogoImg && brandBlackLogoImg.complete && brandBlackLogoImg.naturalWidth > 0) {
            const bLogoW = isV ? 100 : 80;
            const bLogoH = isV ? 30 : 24;
            ctx.drawImage(brandBlackLogoImg, canvasW - bLogoW - 20, canvasH - FOOTER_H + 20, bLogoW, bLogoH);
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
        if (!lastRetoDataUrl || !lastSolucionDataUrl) return;
        const link1 = document.createElement('a');
        link1.download = 'mosaicobg_reto.png';
        link1.href = lastRetoDataUrl;
        link1.click();

        const link2 = document.createElement('a');
        link2.download = 'mosaicobg_solucion.png';
        link2.href = lastSolucionDataUrl;
        link2.click();
    });
});
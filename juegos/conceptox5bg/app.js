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

    // Event listeners for bulk image upload
    bulkDropZone.addEventListener('click', () => bulkImagesFileInput.click());
    bulkImagesFileInput.addEventListener('change', handleBulkImageSelect);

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
        const files = e.dataTransfer.files;
        handleBulkFiles(files);
    });

    function handleBulkFiles(files) {
        const validFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
        handleBulkFilesArray(validFiles);
    }

    function handleBulkImageSelect(e) {
        handleBulkFilesArray(Array.from(e.target.files));
    }

    function handleBulkFilesArray(files) {
        // Limpiar preview anterior
        bulkImagesPreview.innerHTML = '';
        state.bulkImages = [];

        // Procesar cada archivo - máximo 5
        const maxFiles = 5;
        const processed = files.slice(0, maxFiles);

        processed.forEach((file, index) => {
            readFileAsDataURL(file).then((dataURL) => {
                loadImageFromURL(dataURL).then((img) => {
                    if (img) {
                        // Generar label por defecto (nombre sin extensión)
                        const name = file.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ").replace(/-/g, " ");
                        const label = name.charAt(0).toUpperCase() + name.slice(1);

                        // Campo opcional hintNote
                        const hintNote = '';

                        // Inicializar cropX/cropY aleatorios en zona central segura
                        const cropX = 0.22 + Math.random() * 0.36; // 0.22 a 0.78
                        const cropY = 0.22 + Math.random() * 0.36;

                        state.bulkImages.push({
                            file,
                            img,
                            label,
                            hintNote,
                            cropX,
                            cropY,
                            slotIndex: index
                        });

                        // Agregar al preview
                        addBulkImageToPreview({
                            file,
                            img,
                            label,
                            hintNote,
                            cropX,
                            cropY,
                            slotIndex: index
                        });
                    }
                });
            });
        });

        // Habilitar generar si tenemos suficientes imágenes (5 slots)
        updateGenerateBtnState();
    }

    function addBulkImageToPreview(imageData) {
        const div = document.createElement('div');
        div.className = 'preview-step-card';
        div.style.cssText = `
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid var(--border-teal);
      border-radius: var(--radius-md);
      padding: 8px;
      margin: 4px 0;
      color: var(--text-main);
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    `;

        // Mostrar hintNote si existe
        const hintHtml = imageData.hintNote ? `
          <span class="hint-badge" style="
            background: rgba(245, 158, 11, 0.2);
            border: 1px solid var(--accent-cyan);
            border-radius: var(--radius-sm);
            padding: 2px 6px;
            font-size: 0.65rem;
            color: var(--accent-cyan);
            margin-left: 8px;
           ">Pista: ${imageData.hintNote}</span>
        ` : '';

        div.innerHTML = `
      <span>${imageData.label || `Slot ${imageData.slotIndex + 1}`}</span>
      ${hintHtml}
      <div>
        <button class="re-encuadrar-btn" data-index="${imageData.slotIndex}">Re-encuadrar</button>
        <button class="remove-image-btn" data-index="${imageData.slotIndex}">Quitar</button>
      </div>
    `;

        bulkImagesPreview.appendChild(div);

        // Agregar event listeners a los botones recién creados
        const reEncuadrarBtn = div.querySelector('.re-encuadrar-btn');
        if (reEncuadrarBtn) {
            reEncuadrarBtn.addEventListener('click', () => {
                const imageData = state.bulkImages.find(i => i.slotIndex === parseInt(reEncuadrarBtn.dataset.index));
                if (imageData) {
                    // Randomizar nuevo cropX/cropY en zona central segura
                    imageData.cropX = 0.22 + Math.random() * 0.36;
                    imageData.cropY = 0.22 + Math.random() * 0.36;
                    // Actualizar vista (podríamos mostrar un preview pequeño)
                    alert('Recorte re-encuadrado aleatoriamente');
                }
            });
        }

        const removeBtn = div.querySelector('.remove-image-btn');
        if (removeBtn) {
            removeBtn.addEventListener('click', () => {
                // Remover de state
                state.bulkImages = state.bulkImages.filter(i => i.slotIndex !== parseInt(removeBtn.dataset.index));
                // Remover del DOM
                div.remove();
                // Actualizar preview
                renderBulkImagesPreview();
                updateGenerateBtnState();
            });
        }
    }

    function renderBulkImagesPreview() {
        bulkImagesPreview.innerHTML = '';
        state.bulkImages.forEach((imageData, index) => {
            const div = document.createElement('div');
            div.className = 'preview-step-card';
            div.style.cssText = `
        background: rgba(245, 158, 11, 0.1);
        border: 1px solid var(--border-teal);
        border-radius: var(--radius-md);
        padding: 8px;
        margin: 4px 0;
        color: var(--text-main);
        font-size: 0.75rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
      `;

            // Mostrar hintNote si existe
            const hintHtml = imageData.hintNote ? `
          <span class="hint-badge" style="
            background: rgba(245, 158, 11, 0.2);
            border: 1px solid var(--accent-cyan);
            border-radius: var(--radius-sm);
            padding: 2px 6px;
            font-size: 0.65rem;
            color: var(--accent-cyan);
            margin-left: 8px;
           ">Pista: ${imageData.hintNote}</span>
        ` : '';

            div.innerHTML = `
        <img src="${imageData.img ? imageData.img.src : ''}" style="width:42px;height:42px;object-fit:cover;border-radius:6px;margin-right:8px;"><span>${imageData.label || `Pista ${index + 1}`}</span>
        ${hintHtml}
        <div>
          <button class="re-encuadrar-btn" data-index="${imageData.slotIndex}">Re-encuadrar</button>
          <button class="remove-image-btn" data-index="${imageData.slotIndex}">Quitar</button>
        </div>
      `;

            bulkImagesPreview.appendChild(div);
        });

        // Re-agregar event listeners
        setupBulkImageButtons();
        updateGenerateBtnState();
    }

    function setupBulkImageButtons() {
        const reEncuadrarBtns = document.querySelectorAll('.re-encuadrar-btn');
        reEncuadrarBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.index);
                const imageData = state.bulkImages.find(i => i.slotIndex === index);
                if (imageData) {
                    imageData.cropX = 0.22 + Math.random() * 0.36;
                    imageData.cropY = 0.22 + Math.random() * 0.36;
                    alert('Recorte re-encuadrado aleatoriamente');
                }
            });
        });

        const removeBtns = document.querySelectorAll('.remove-image-btn');
        removeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const index = parseInt(btn.dataset.index);
                state.bulkImages = state.bulkImages.filter(i => i.slotIndex !== index);
                // Remover del DOM - encontrar y remover
                const previewDivs = bulkImagesPreview.querySelectorAll('.preview-step-card');
                previewDivs.forEach(div => {
                    const innerIndex = parseInt(div.querySelector('.re-encuadrar-btn').dataset.index);
                    if (innerIndex === index) {
                        div.remove();
                    }
                });
                renderBulkImagesPreview();
                updateGenerateBtnState();
            });
        });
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

        // Procesar imágenes bulk
        let imagesToProcess = state.bulkImages;

        // Determinar tamaño de grilla (siempre 5 slots)
        const sizeNum = 5; // 5x5 para conceptox5bg (aunque es layout 3+2)
        const cellSize = isVertical ? Math.round((canvasH - 200) / sizeNum) : Math.round((canvasW - 200) / sizeNum);

        // Generar layout de 5 slots (3 arriba + 2 abajo)
        const slotsLayout = computeFiveSlotsLayout(0, 0, isVertical ? canvasW : canvasW, 8, cellSize);

        // --- Tarjeta 1: Reto ---
        const retoCanvas = document.createElement('canvas');
        retoCanvas.width = canvasW;
        retoCanvas.height = canvasH;
        const retoCtx = retoCanvas.getContext('2d');

        // Fondo Cyberpunk Dark Gradient
        retoCtx.fillStyle = '#0c1a24';
        retoCtx.fillRect(0, 0, canvasW, canvasH);

        // Destellos Neón Dorados
        retoCtx.save();
        retoCtx.fillStyle = 'rgba(245, 158, 11, 0.18)';
        retoCtx.beginPath();
        retoCtx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
        retoCtx.fill();

        retoCtx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        retoCtx.beginPath();
        retoCtx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
        retoCtx.fill();
        retoCtx.restore();

        // ── Header Bar Superior ──
        const HEADER_H = isVertical ? 170 : 100;
        retoCtx.fillStyle = 'rgba(12, 26, 36, 0.9)';
        retoCtx.fillRect(0, 0, canvasW, HEADER_H);

        retoCtx.fillStyle = '#f59e0b';
        retoCtx.fillRect(0, 0, canvasW, isVertical ? 8 : 6);

        // Título y Logo del Header
        if (isVertical) {
            const logoSize = 130;
            const gapX = 20;
            const subText = '🧠 CONCEPTO x5';

            retoCtx.font = '900 54px "Outfit", sans-serif';
            const titleW = retoCtx.measureText('CONCEPTO').width;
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
                retoCtx.shadowColor = 'rgba(245, 158, 11, 0.45)';
                retoCtx.shadowBlur = 18;
                retoCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                retoCtx.restore();
            }

            const textX = logoX + logoSize + gapX;
            retoCtx.save();
            retoCtx.fillStyle = '#ffffff';
            retoCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            retoCtx.shadowBlur = 14;
            retoCtx.fillText('CONCEPTO', textX, centerY - 6);
            retoCtx.restore();

            retoCtx.save();
            retoCtx.fillStyle = '#f59e0b';
            retoCtx.font = '700 22px "Outfit", sans-serif';
            retoCtx.fillText(subText, textX, centerY + 30);
            retoCtx.restore();
        } else {
            const logoSize = 78;
            const logoX = 24;
            const logoY = (HEADER_H - logoSize) / 2;

            if (brandLogoImg && brandLogoImg.complete && brandLogoImg.naturalWidth > 0) {
                retoCtx.save();
                retoCtx.shadowColor = 'rgba(245, 158, 11, 0.45)';
                retoCtx.shadowBlur = 14;
                retoCtx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
                retoCtx.restore();
            }

            const titleX = 118;
            const titleY = HEADER_H / 2 + 8;
            retoCtx.save();
            retoCtx.fillStyle = '#ffffff';
            retoCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            retoCtx.shadowBlur = 12;
            retoCtx.font = '900 40px "Outfit", sans-serif';
            retoCtx.fillText('CONCEPTO', titleX, titleY);
            retoCtx.restore();

            retoCtx.save();
            retoCtx.fillStyle = '#f59e0b';
            retoCtx.font = '700 15px "Outfit", sans-serif';
            retoCtx.fillText('4 Fotos 1 Palabra Invertido', titleX, titleY + 22);
            retoCtx.restore();

            if (secretWord) {
                retoCtx.save();
                retoCtx.font = '700 15px "Outfit", sans-serif';
                retoCtx.fillStyle = '#f59e0b';
                retoCtx.fillText(secretWord, 24, 54);
                retoCtx.restore();
            }
        }

        // ── Área de los 5 Slots ──
        let frameX, frameY, frameW, frameH;

        if (isVertical) {
            frameW = 920;
            frameH = 920; // Cuadrado 1:1 idéntico al editor
            frameX = (canvasW - frameW) / 2;
            frameY = 200;
        } else {
            frameW = 500;
            frameH = 500; // Cuadrado 1:1 idéntico al editor
            frameX = (canvasW - frameW) / 2;
            frameY = 118;
        }

        // Dibujar los 5 slots de imágenes
        for (let i = 0; i < 5; i++) {
            const slotData = state.bulkImages[i];
            const slotInfo = slotsLayout[i];
            const cropX = slotData ? slotData.cropX : 0.5;
            const cropY = slotData ? slotData.cropY : 0.5;

            const cellX = slotInfo.x + 4;
            const cellY = slotInfo.y + 4;

            // Dibujar imagen recortada en la tarjeta de reto
            if (slotData && slotData.img && slotData.img.complete) {
                // Para la tarjeta de reto, usamos el recorte normal
                const minSide = Math.min(slotData.img.width, slotData.img.height);
                const sSize = Math.max(24, Math.round(minSide * 0.38)); // Medio por defecto
                const maxOffsetX = Math.max(0, slotData.img.width - sSize);
                const maxOffsetY = Math.max(0, slotData.img.height - sSize);
                const sx = Math.round(maxOffsetX * cropX);
                const sy = Math.round(maxOffsetY * cropY);

                retoCtx.save();
                retoCtx.beginPath();
                retoCtx.roundRect(cellX, cellY, slotInfo.size - 8, slotInfo.size - 8, 16);
                retoCtx.clip();
                retoCtx.drawImage(slotData.img, sx, sy, sSize, sSize, cellX, cellY, slotInfo.size - 8, slotInfo.size - 8);
                retoCtx.restore();
            } else {
                // Celda vacía con pregunta
                retoCtx.fillStyle = 'rgba(245, 158, 11, 0.1)';
                retoCtx.fillRect(cellX, cellY, slotInfo.size - 8, slotInfo.size - 8);

                // Agregar número de slot
                retoCtx.fillStyle = '#f59e0b';
                retoCtx.font = '900 14px "Outfit", sans-serif';
                retoCtx.textAlign = 'center';
                retoCtx.fillText(i + 1, cellX + (slotInfo.size - 8) / 2, cellY + (slotInfo.size - 8) / 2 + 4);
            }

            // Agregar etiqueta de coordenada/número
            retoCtx.fillStyle = '#f59e0b';
            retoCtx.font = '700 10px "Outfit", sans-serif';
            retoCtx.textAlign = 'center';
            retoCtx.fillText(i + 1, slotInfo.x + slotInfo.size / 2, slotInfo.y + 16);
        }

        // ── Mostrar palabra secreta o máscara ──
        const wordMaskY = isVertical ? 1650 : 737;

        if (isVertical) {
            retoCtx.fillStyle = '#f59e0b';
            retoCtx.font = '900 32px "Outfit", sans-serif';
            retoCtx.textAlign = 'center';
            retoCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            retoCtx.shadowBlur = 10;
            if (showWordMaskCheck && showWordMaskCheck.checked) {
                // Máscara de guiones por letra
                const cleanWord = secretWord.replace(/\s+/g, '').replace(/[^a-zA-Z]/g, '');
                const maskedWord = cleanWord.split('').map((_, i) => i % 2 === 0 ? '_' : '_').join(' ');
                retoCtx.fillText(`${maskedWord} (${cleanWord.length} letras)`, canvasW / 2, wordMaskY + 20);
            } else {
                retoCtx.fillText('¡Adivina el concepto!', canvasW / 2, wordMaskY + 20);
            }
        } else {
            retoCtx.fillStyle = '#f59e0b';
            retoCtx.font = '900 28px "Outfit", sans-serif';
            retoCtx.textAlign = 'center';
            retoCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            retoCtx.shadowBlur = 8;
            if (showWordMaskCheck && showWordMaskCheck.checked) {
                const cleanWord = secretWord.replace(/\s+/g, '').replace(/[^a-zA-Z]/g, '');
                retoCtx.fillText(`_ _ _ _ _ _ _ (${cleanWord.length} letras)`, canvasW / 2, wordMaskY + 20);
            } else {
                retoCtx.fillText('¡Adivina el concepto!', canvasW / 2, wordMaskY + 20);
            }
        }

        // ── Badge y Footer ──
        drawCreatorBadge(retoCtx, canvasW, canvasH, aspectRatio);
        drawCardFooter(retoCtx, canvasW, canvasH, aspectRatio);

        // Guardar tarjeta de reto
        const retoResults = retoCanvas.toDataURL('image/png');

        // --- Tarjeta 2: Solución ---
        const solucionCanvas = document.createElement('canvas');
        solucionCanvas.width = canvasW;
        solucionCanvas.height = canvasH;
        const solucionCtx = solucionCanvas.getContext('2d');

        // Fondo Cyberpunk Dark Gradient (azul marino)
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

        // ── Header Bar Superior ──
        solucionCtx.fillStyle = 'rgba(15, 30, 44, 0.9)';
        solucionCtx.fillRect(0, 0, canvasW, HEADER_H);

        solucionCtx.fillStyle = '#f59e0b';
        solucionCtx.fillRect(0, 0, canvasW, isVertical ? 8 : 6);

        // Título y Logo del Header
        if (isVertical) {
            const logoSize = 130;
            const gapX = 20;
            const subText = 'SOLUCIÓN REVELADA';

            solucionCtx.font = '900 54px "Outfit", sans-serif';
            const titleW = solucionCtx.measureText('CONCEPTO x5').width;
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
            solucionCtx.fillText('CONCEPTO x5', textX, centerY - 6);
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
            const aTitleGrad = solucionCtx.createLinearGradient(titleX, 0, titleX + 320, 0);
            aTitleGrad.addColorStop(0, '#ffffff');
            aTitleGrad.addColorStop(0.5, '#f59e0b');
            aTitleGrad.addColorStop(1, '#ec4899');

            solucionCtx.fillStyle = aTitleGrad;
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            solucionCtx.shadowBlur = 12;
            solucionCtx.font = '900 40px "Outfit", sans-serif';
            solucionCtx.fillText('CONCEPTO x5', titleX, titleY);
            solucionCtx.restore();

            solucionCtx.save();
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '700 15px "Outfit", sans-serif';
            solucionCtx.fillText('4 Fotos 1 Palabra Invertido', titleX, titleY + 22);
            solucionCtx.restore();

            if (secretWord) {
                solucionCtx.save();
                solucionCtx.font = '700 15px "Outfit", sans-serif';
                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.fillText(secretWord, 24, 54);
                solucionCtx.restore();
            }
        }

        // ── Composición de las imágenes en la tarjeta de solución ──
        // Mostrar las imágenes completas (cover) en los mismos positions
        for (let i = 0; i < 5; i++) {
            const slotData = state.bulkImages[i];
            const slotInfo = slotsLayout[i];

            const cellX = slotInfo.x + 4;
            const cellY = slotInfo.y + 4;

            const cropX = slotData ? slotData.cropX : 0.5;
            const cropY = slotData ? slotData.cropY : 0.5;

            // Dibujar la imagen completa (cover) en lugar del recorte
            if (slotData && slotData.img.complete) {
                // Dibujar imagen cover centrada dentro de un recuadro
                const imgSize = Math.min(slotInfo.size * 0.8, 180);
                const imgX = cellX + (slotInfo.size - imgSize) / 2;
                const imgY = cellY + (slotInfo.size - imgSize) / 2;

                // Usar drawImage con las coordenadas de recorte normalizadas pero mostrando más
                solucionCtx.save();
                solucionCtx.beginPath();
                solucionCtx.roundRect(imgX, imgY, imgSize, imgSize, 12);
                solucionCtx.clip();

                // Calcular offsets para cover - centrar la imagen
                const sSize = Math.max(24, Math.round(Math.min(slotData.img.width, slotData.img.height) * 1.0));
                const sx = Math.max(0, (slotData.img.width - sSize) / 2);
                const sy = Math.max(0, (slotData.img.height - sSize) / 2);

                solucionCtx.drawImage(slotData.img, sx, sy, sSize, sSize, imgX, imgY, imgSize, imgSize);
                solucionCtx.restore();

                // Borde neón alrededor de la imagen
                solucionCtx.save();
                solucionCtx.strokeStyle = '#f59e0b';
                solucionCtx.lineWidth = 3;
                solucionCtx.roundRect(imgX - 2, imgY - 2, imgSize + 4, imgSize + 4, 14);
                solucionCtx.stroke();
                solucionCtx.restore();

                // Número de celda en esquina superior izquierda
                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.font = '900 14px "Outfit", sans-serif';
                solucionCtx.textAlign = 'center';
                solucionCtx.fillText(i + 1, cellX + 12, cellY + 24);
            } else {
                // Celda vacía
                solucionCtx.fillStyle = 'rgba(245, 158, 11, 0.1)';
                solucionCtx.fillRect(cellX, cellY, slotInfo.size - 8, slotInfo.size - 8);

                // Agregar número de slot
                solucionCtx.fillStyle = '#f59e0b';
                solucionCtx.font = '900 14px "Outfit", sans-serif';
                solucionCtx.textAlign = 'center';
                solucionCtx.fillText(i + 1, cellX + 12, cellY + (slotInfo.size - 8) / 2 + 4);
            }

            // Agregar etiqueta de coordenada
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '700 10px "Outfit", sans-serif';
            solucionCtx.textAlign = 'center';
            solucionCtx.fillText(i + 1, slotInfo.x + slotInfo.size / 2, slotInfo.y + 16);
        }

        // ── Mostrar palabra secreta o mensaje ──


        if (isVertical) {
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '900 32px "Outfit", sans-serif';
            solucionCtx.textAlign = 'center';
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            solucionCtx.shadowBlur = 10;
            if (showWordMaskCheck && showWordMaskCheck.checked) {
                const cleanWord = secretWord.replace(/\s+/g, '').replace(/[^a-zA-Z]/g, '');
                solucionCtx.fillText(`¡El concepto es: ${secretWord}!`, canvasW / 2, wordMaskY + 20);
            } else {
                solucionCtx.fillText('¡Adivina el concepto!', canvasW / 2, wordMaskY + 20);
            }
        } else {
            solucionCtx.fillStyle = '#f59e0b';
            solucionCtx.font = '900 28px "Outfit", sans-serif';
            solucionCtx.textAlign = 'center';
            solucionCtx.shadowColor = 'rgba(245, 158, 11, 0.6)';
            solucionCtx.shadowBlur = 8;
            if (showWordMaskCheck && showWordMaskCheck.checked) {
                const cleanWord = secretWord.replace(/\s+/g, '').replace(/[^a-zA-Z]/g, '');
                solucionCtx.fillText(`¡El concepto es: ${secretWord}!`, canvasW / 2, wordMaskY + 20);
            } else {
                solucionCtx.fillText('¡Adivina el concepto!', canvasW / 2, wordMaskY + 20);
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
        <img src="${retoResults}" alt="Tarjeta Concepto Reto" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
        <div style="margin-top: 12px;">
          <button class="btn-download-card" data-type="reto">Descargar Reto</button>
        </div>
      </div>
      <div class="card-glass" style="padding: 20px; text-align: center;">
        <h3>Tarjeta Solución</h3>
        <img src="${solucionResults}" alt="Tarjeta Concepto Solución" style="max-width: 100%; border-radius: 8px; margin-top: 12px;">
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
                link.download = `conceptox5bg_${type}.png`;
                link.href = type === 'reto' ? lastRetoDataUrl : lastSolucionDataUrl;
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
        location.reload();
    });

    downloadAllBtn.addEventListener('click', () => {
        if (!lastRetoDataUrl || !lastSolucionDataUrl) return;
        const link1 = document.createElement('a');
        link1.download = 'conceptox5bg_reto.png';
        link1.href = lastRetoDataUrl;
        link1.click();

        const link2 = document.createElement('a');
        link2.download = 'conceptox5bg_solucion.png';
        link2.href = lastSolucionDataUrl;
        link2.click();
    });

    // ── 8. FUNCIÓN: drawCreatorBadge (adaptado de collagebg) ─────────────────
    function drawCreatorBadge(ctx, canvasW, canvasH, aspectRatio = '1:1') {
        const isV = aspectRatio === '9:16';
        const badgeH = isV ? 80 : 50;
        const badgeY = isV ? canvasH - 40 : canvasH - badgeH - 20;

        // Fondo del badge
        ctx.fillStyle = 'rgba(20, 184, 166, 0.8)';
        ctx.fillRect(20, badgeY, 200, badgeH);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(24, badgeY + 4, 192, badgeH - 8);

        // Texto del creador
        ctx.fillStyle = '#ffffff';
        ctx.font = isV ? '700 14px "Outfit", sans-serif' : '700 12px "Outfit", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Creado por:', 28, badgeY + 25);

        // Nombre e IG del creador (usando valores del form)
        const creatorName = creatorNameInput ? creatorNameInput.value.trim() : 'Anónimo';
        const creatorIg = creatorIgInput ? creatorIgInput.value.trim() : '';
        if (creatorIg) {
            ctx.fillText(creatorIg, 28, badgeY + 45);
        } else {
            ctx.fillText(creatorName, 28, badgeY + 45);
        }
    }

    // ── 9. FUNCIÓN: drawCardFooter (adaptado de collagebg) ───────────────────
    function drawCardFooter(ctx, canvasW = 1000, canvasH = 1000, aspectRatio = '1:1') {
        const isV = aspectRatio === '9:16';
        const FOOTER_H = isV ? 140 : 95;

        // Pie de tarjeta inferior
        ctx.fillStyle = 'rgba(18, 8, 34, 0.9)';
        ctx.fillRect(0, canvasH - FOOTER_H, canvasW, FOOTER_H);

        // QR y logos
        if (brandQRImg && brandQRImg.complete && brandQRImg.naturalWidth > 0) {
            const qrX = 20;
            const qrY = canvasH - FOOTER_H + 20;
            const qrSize = isV ? 40 : 32;
            ctx.save();
            ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
            ctx.shadowBlur = 10;
            ctx.drawImage(brandQRImg, qrX, qrY, qrSize, qrSize);
            ctx.restore();
        }

        // Texto "Creado por"
        ctx.fillStyle = '#f59e0b';
        ctx.font = isV ? '700 14px "Outfit", sans-serif' : '700 12px "Outfit", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Creado por:', 70, canvasH - FOOTER_H + 40);

        // Logo negro
        if (brandBlackLogoImg && brandBlackLogoImg.complete && brandBlackLogoImg.naturalWidth > 0) {
            const blackLogoX = 200;
            const blackLogoY = canvasH - FOOTER_H + 20;
            const blackLogoSize = isV ? 32 : 24;
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = 5;
            ctx.drawImage(brandBlackLogoImg, blackLogoX, blackLogoY, blackLogoSize, blackLogoSize);
            ctx.restore();
        }

        // Texto "Sistema creado por"
        ctx.fillStyle = '#64748b';
        ctx.font = isV ? '700 10px "Outfit", sans-serif' : '700 8px "Outfit", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Sistema creado por', 240, canvasH - FOOTER_H + 40);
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

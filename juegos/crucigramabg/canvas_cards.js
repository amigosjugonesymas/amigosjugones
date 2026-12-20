// canvas_cards.js — CrucigramaBG Canvas Cards Generator
(function (global) {
    'use strict';

    // ── Utilidades auxiliares para dibujar en Canvas ─────────────────────────
    function drawRoundRect(ctx, x, y, w, h, radii = 0) {
        if (typeof radii === 'number') {
            radii = { tl: radii, tr: radii, br: radii, bl: radii };
        } else {
            radii = Object.assign({ tl: 0, tr: 0, br: 0, bl: 0 }, radii);
        }
        ctx.beginPath();
        ctx.moveTo(x + radii.tl, y);
        ctx.lineTo(x + w - radii.tr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radii.tr);
        ctx.lineTo(x + w, y + h - radii.br);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radii.br, y + h);
        ctx.lineTo(x + radii.bl, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radii.bl);
        ctx.lineTo(x, y + radii.tl);
        ctx.quadraticCurveTo(x, y, x + radii.tl, y);
        ctx.closePath();
    }

    function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        let currentY = y;
        for (let i = 0; i < words.length; i++) {
            const testLine = line + words[i] + ' ';
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && i > 0) {
                ctx.fillText(line, x, currentY);
                line = words[i] + ' ';
                currentY += lineHeight;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, x, currentY);
        return currentY;
    }

    // ── Carga segura de imágenes (Logo, QR, Black) ───────────────────────────
    function loadImage(src) {
        return new Promise((resolve) => {
            if (!src) {
                resolve(null);
                return;
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => {
                console.warn('No se pudo cargar asset de imagen, continuando sin él.');
                resolve(null);
            };
            img.src = src;
        });
    }

    // ── Cabecera Corporativa ─────────────────────────────────────────────────
    function drawHeader(ctx, canvasW, headerH, titleText = 'CRUCIGRAMABG', brandLogoImg = null) {
        const isStory = headerH > 140;
        ctx.save();
        ctx.fillStyle = 'rgba(10, 6, 20, 0.95)';
        ctx.fillRect(0, 0, canvasW, headerH);

        // Línea inferior degradada neón
        const gradLine = ctx.createLinearGradient(0, headerH - 2, canvasW, headerH - 2);
        gradLine.addColorStop(0, '#00c2a8');
        gradLine.addColorStop(0.5, '#ffd100');
        gradLine.addColorStop(1, '#7b3bc6');
        ctx.fillStyle = gradLine;
        ctx.fillRect(0, headerH - 2, canvasW, 2);

        // Badge superior comunidad
        ctx.font = `bold ${isStory ? 20 : 16}px "Outfit", sans-serif`;
        ctx.fillStyle = '#00c2a8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('COMUNIDAD AMIGOS JUGONES', canvasW / 2, isStory ? 28 : 18);

        // Título principal
        ctx.font = `900 ${isStory ? 48 : 36}px "Outfit", sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(titleText, canvasW / 2, isStory ? 56 : 42);

        // Logo si existe
        if (brandLogoImg) {
            const logoSize = isStory ? 70 : 54;
            const logoX = 35;
            const logoY = Math.round((headerH - logoSize) / 2);
            ctx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
        }

        ctx.restore();
    }

    // ── Pie Corporativo ──────────────────────────────────────────────────────
    function drawFooter(ctx, canvasW, canvasH, aspectRatio, qrImg = null, blackLogoImg = null) {
        const isVertical = (aspectRatio === '9:16');
        const footerH = isVertical ? 260 : 95;
        const footerY = canvasH - footerH;

        ctx.save();
        ctx.fillStyle = 'rgba(10, 6, 20, 0.96)';
        ctx.fillRect(0, footerY, canvasW, footerH);

        // Línea superior del footer
        ctx.fillStyle = 'rgba(0, 194, 168, 0.45)';
        ctx.fillRect(0, footerY, canvasW, 2);

        // 1. QR a la izquierda
        const qrCardW = isVertical ? 160 : 75;
        const qrCardH = isVertical ? 160 : 75;
        const qrCardX = isVertical ? 30 : 25;
        const qrCardY = footerY + Math.round((footerH - qrCardH) / 2);

        ctx.fillStyle = '#ffffff';
        drawRoundRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, 12);
        ctx.fill();

        if (qrImg) {
            const pad = 6;
            ctx.drawImage(qrImg, qrCardX + pad, qrCardY + pad, qrCardW - pad * 2, qrCardH - pad * 2);
        }

        // Texto junto al QR (solo en 9:16)
        if (isVertical) {
            ctx.font = 'bold 22px "Outfit", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText('¡Escanea y', qrCardX + qrCardW + 20, qrCardY + 45);
            ctx.fillText('juega gratis!', qrCardX + qrCardW + 20, qrCardY + 75);
            ctx.font = '16px "Outfit", sans-serif';
            ctx.fillStyle = '#00c2a8';
            ctx.fillText('amigosjugonesymas.cl', qrCardX + qrCardW + 20, qrCardY + 115);
        }

        // 2. Instagram al centro/derecha
        const igCenterX = isVertical ? (canvasW / 2) : (canvasW - 280);
        const igCenterY = footerY + Math.round(footerH / 2);

        ctx.font = `bold ${isVertical ? 22 : 18}px "Outfit", sans-serif`;
        ctx.fillStyle = '#ffd100';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📸 @amigosjugonesymas', igCenterX, isVertical ? igCenterY - 20 : igCenterY);

        ctx.font = `${isVertical ? 16 : 14}px "Outfit", sans-serif`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillText('¡Comparte tu resultado con #CrucigramaBG!', igCenterX, isVertical ? igCenterY + 20 : igCenterY + 22);

        // 3. Logo Black a la derecha
        if (blackLogoImg) {
            const blackW = isVertical ? 90 : 70;
            const blackH = isVertical ? 50 : 38;
            const blackX = canvasW - blackW - (isVertical ? 35 : 25);
            const blackY = footerY + Math.round((footerH - blackH) / 2);
            ctx.drawImage(blackLogoImg, blackX, blackY, blackW, blackH);
        }

        ctx.restore();
    }

    // ── Insignia de Creador ──────────────────────────────────────────────────
    function drawCreatorBadge(ctx, canvasW, footerY, creatorName, creatorIg, aspectRatio) {
        const isVertical = (aspectRatio === '9:16');
        const badgeH = isVertical ? 56 : 42;
        const text = `Creado por: ${creatorName || 'Comunidad'} (${creatorIg ? '@' + creatorIg.replace(/^@/, '') : '@amigosjugonesymas'})`;

        ctx.save();
        ctx.font = `bold ${isVertical ? 20 : 16}px "Outfit", sans-serif`;
        const textWidth = ctx.measureText(text).width;
        const badgeW = Math.min(canvasW - 60, textWidth + 50);
        const badgeX = Math.round((canvasW - badgeW) / 2);
        const badgeY = footerY - badgeH - (isVertical ? 25 : 15);

        ctx.fillStyle = 'rgba(25, 12, 45, 0.9)';
        ctx.strokeStyle = 'rgba(0, 194, 168, 0.4)';
        ctx.lineWidth = 2;
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvasW / 2, badgeY + badgeH / 2);
        ctx.restore();
    }

    // ── Renderizador de Cuadrícula de Crucigrama ─────────────────────────────
    function renderCrosswordGrid(ctx, gridData, startX, startY, totalW, totalH, mode, seed = 12345) {
        if (!gridData || !gridData.grid) return;
        const grid = gridData.grid;
        const rows = grid.length;
        const cols = grid[0].length;

        const cellW = totalW / cols;
        const cellH = totalH / rows;
        const cellSize = Math.min(cellW, cellH);

        const gridActualW = cols * cellSize;
        const gridActualH = rows * cellSize;
        const offsetX = startX + (totalW - gridActualW) / 2;
        const offsetY = startY + (totalH - gridActualH) / 2;

        // Generador pseudo-aleatorio simple basado en semilla para modo reto (1 letra por palabra)
        let randSeed = seed;
        function pseudoRandom() {
            randSeed = (randSeed * 9301 + 49297) % 233280;
            return randSeed / 233280;
        }

        // Recopilar celdas activas por palabra para los modos reto (1, 2, 3)
        const wordRevealedCells = new Map();
        if (mode === 'reto1' || mode === 'reto2' || mode === 'reto3') {
            const words = gridData.placedWords || [];
            // Desplazamiento de índice según el modo para elegir letras distintas
            const offsetIndex = mode === 'reto1' ? 0 : (mode === 'reto2' ? 1 : 2);
            words.forEach((w, wIdx) => {
                const wordStr = String(w.normalizedAnswer || '').toUpperCase();
                const len = wordStr.length;
                if (len === 0) return;
                const targetIdx = (wIdx + offsetIndex) % len;

                // Encontrar las coordenadas de la letra targetIdx de esta palabra
                let currR = w.row;
                let currC = w.col;
                for (let i = 0; i < len; i++) {
                    if (i === targetIdx) {
                        const key = `${currR},${currC}`;
                        wordRevealedCells.set(key, wordStr[targetIdx]);
                        break;
                    }
                    if (w.direction === 'across') currC++;
                    else currR++;
                }
            });
        }

        // Mapeo de números de celdas (el engine los guarda en cada celda activa)
        const cellNumbers = {};
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = grid[r][c];
                if (cell && cell.isActive && cell.number != null) {
                    cellNumbers[`${r},${c}`] = cell.number;
                }
            }
        }

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = grid[r][c];
                const x = offsetX + c * cellSize;
                const y = offsetY + r * cellSize;

                ctx.save();
                if (!cell || !cell.isActive) {
                    // Celda vacía / inactiva
                    ctx.fillStyle = 'rgba(20, 10, 35, 0.4)';
                    drawRoundRect(ctx, x + 2, y + 2, cellSize - 4, cellSize - 4, 6);
                    ctx.fill();
                } else {
                    // Celda activa
                    ctx.fillStyle = '#ffffff';
                    ctx.strokeStyle = '#00c2a8';
                    ctx.lineWidth = 1.5;
                    drawRoundRect(ctx, x + 2, y + 2, cellSize - 4, cellSize - 4, 6);
                    ctx.fill();
                    ctx.stroke();

                    // Número de celda (si existe)
                    const cellKey = `${r},${c}`;
                    const num = cellNumbers[cellKey];
                    if (num !== undefined) {
                        ctx.font = `bold ${Math.max(10, Math.floor(cellSize * 0.32))}px "Outfit", sans-serif`;
                        ctx.fillStyle = '#7b3bc6';
                        ctx.textAlign = 'left';
                        ctx.textBaseline = 'top';
                        ctx.fillText(num, x + 5, y + 4);
                    }

                    // Contenido de la celda según el modo
                    let letterToShow = '';
                    if (mode === 'resuelto') {
                        letterToShow = String(cell.letter || '').toUpperCase();
                    } else if (mode === 'reto1' || mode === 'reto2' || mode === 'reto3') {
                        if (wordRevealedCells.has(cellKey)) {
                            letterToShow = wordRevealedCells.get(cellKey);
                        }
                    } // modo 'vacio' no muestra ninguna letra

                    if (letterToShow) {
                        ctx.font = `bold ${Math.floor(cellSize * 0.55)}px "Outfit", sans-serif`;
                        ctx.fillStyle = '#120822';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(letterToShow, x + cellSize / 2, y + cellSize / 2 + 2);
                    }
                }
                ctx.restore();
            }
        }
    }

    // ── Renderizador de Tarjeta de Pistas (Tarjeta 6) ─────────────────────────
    function renderCluesCardCanvas(ctx, canvasW, canvasH, gridData, headerH, footerY, titleText) {
        ctx.save();
        ctx.font = `bold 28px "Outfit", sans-serif`;
        ctx.fillStyle = '#ffd100';
        ctx.textAlign = 'center';
        ctx.fillText('📋 PISTAS DEL CRUCIGRAMA', canvasW / 2, headerH + 45);

        const contentY = headerH + 80;
        const contentH = footerY - contentY - 30;
        const colW = (canvasW - 90) / 2;
        const leftX1 = 40;
        const leftX2 = canvasW / 2 + 10;

        const horizontales = gridData.cluesAcross || [];
        const verticales = gridData.cluesDown || [];

        // Columna Izquierda: Horizontales
        ctx.font = 'bold 22px "Outfit", sans-serif';
        ctx.fillStyle = '#00c2a8';
        ctx.textAlign = 'left';
        ctx.fillText('▶ HORIZONTALES', leftX1, contentY + 25);

        let currentY1 = contentY + 60;
        ctx.font = '16px "Outfit", sans-serif';
        ctx.fillStyle = '#ffffff';

        for (const h of horizontales) {
            if (currentY1 - contentY > contentH) {
                ctx.fillText('… más pistas en el pie de publicación', leftX1, currentY1);
                break;
            }
            const text = `${h.number != null ? h.number : '•'}. ${h.clue}`;
            currentY1 = wrapText(ctx, text, leftX1, currentY1, colW - 10, 22) + 10;
        }

        // Columna Derecha: Verticales
        ctx.font = 'bold 22px "Outfit", sans-serif';
        ctx.fillStyle = '#00c2a8';
        ctx.fillText('▶ VERTICALES', leftX2, contentY + 25);

        let currentY2 = contentY + 60;
        ctx.font = '16px "Outfit", sans-serif';
        ctx.fillStyle = '#ffffff';

        for (const v of verticales) {
            if (currentY2 - contentY > contentH) {
                ctx.fillText('… más pistas en el pie de publicación', leftX2, currentY2);
                break;
            }
            const text = `${v.number != null ? v.number : '•'}. ${v.clue}`;
            currentY2 = wrapText(ctx, text, leftX2, currentY2, colW - 10, 22) + 10;
        }

        ctx.restore();
    }

    // ── Función Principal Generadora de las 6 Tarjetas ────────────────────────
    async function generateAllCards(engineResult, options = {}) {
        const {
            creatorName = 'Comunidad',
            creatorIg = 'amigosjugonesymas',
            aspectRatio = '1:1', // '1:1' o '9:16'
            title = 'Crucigrama BG'
        } = options;

        const isVertical = (aspectRatio === '9:16');
        const canvasW = isVertical ? 1080 : 1000;
        const canvasH = isVertical ? 1920 : 1000;
        const headerH = isVertical ? 160 : 120;
        const footerH = isVertical ? 260 : 95;
        const footerY = canvasH - footerH;

        // Cargar assets de marca
        const [brandLogoImg, brandBlackLogoImg, brandQRImg] = await Promise.all([
            loadImage(window.BRAND_LOGO_DATA_URL),
            loadImage(window.BLACK_LOGO_DATA_URL),
            loadImage(window.BRAND_QR_DATA_URL)
        ]);

        const cardsConfig = [
            { id: 'crucigrama_vacio', title: 'Tarjeta 1: Vacío', type: 'vacio', subtitle: '¡Resuelve el crucigrama desde cero!' },
            { id: 'crucigrama_reto1', title: 'Tarjeta 2: Reto 1', type: 'reto1', subtitle: 'Pista Nivel 1 (1 letra por palabra)' },
            { id: 'crucigrama_reto2', title: 'Tarjeta 3: Reto 2', type: 'reto2', subtitle: 'Pista Nivel 2 (1 letra alternativa)' },
            { id: 'crucigrama_reto3', title: 'Tarjeta 4: Reto 3', type: 'reto3', subtitle: 'Pista Nivel 3 (1 letra avanzada)' },
            { id: 'crucigrama_solucion', title: 'Tarjeta 5: Solución', type: 'resuelto', subtitle: 'Solución completa del crucigrama' },
            { id: 'crucigrama_pistas', title: 'Tarjeta 6: Pistas', type: 'pistas', subtitle: 'Definiciones horizontales y verticales' }
        ];

        const generatedCards = [];

        for (let cfg of cardsConfig) {
            const canvas = document.createElement('canvas');
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');

            // Fondo general
            ctx.fillStyle = '#0a0614';
            ctx.fillRect(0, 0, canvasW, canvasH);

            // Cabecera
            drawHeader(ctx, canvasW, headerH, title.toUpperCase(), brandLogoImg);

            // Pie y Creador Badge
            drawFooter(ctx, canvasW, canvasH, aspectRatio, brandQRImg, brandBlackLogoImg);
            drawCreatorBadge(ctx, canvasW, footerY, creatorName, creatorIg, aspectRatio);

            // Área central para cuadrícula o pistas
            const topBoundary = headerH + 20;
            const bottomBoundary = footerY - (isVertical ? 90 : 70);
            const availableH = bottomBoundary - topBoundary;
            const availableW = canvasW - 80;

            if (cfg.type === 'pistas') {
                renderCluesCardCanvas(ctx, canvasW, canvasH, engineResult, headerH, footerY, title);
            } else {
                // Subtítulo de tarjeta
                ctx.font = `bold ${isVertical ? 24 : 20}px "Outfit", sans-serif`;
                ctx.fillStyle = '#ffd100';
                ctx.textAlign = 'center';
                ctx.fillText(cfg.subtitle, canvasW / 2, topBoundary + 25);

                const gridTopY = topBoundary + 50;
                const gridH = availableH - 50;
                renderCrosswordGrid(ctx, engineResult, 40, gridTopY, availableW, gridH, cfg.type);
            }

            const dataUrl = canvas.toDataURL('image/png');
            generatedCards.push({
                id: cfg.id,
                title: cfg.title,
                type: cfg.type,
                dataUrl: dataUrl
            });
        }

        return generatedCards;
    }

    const CrucigramaBGCanvas = {
        version: '1.0.0',
        generateAllCards
    };

    global.CrucigramaBGCanvas = CrucigramaBGCanvas;
})(typeof window !== 'undefined' ? window : this);

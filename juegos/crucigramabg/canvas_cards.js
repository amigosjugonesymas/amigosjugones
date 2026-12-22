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
    function drawHeader(ctx, canvasW, headerH, brandLogoImg = null, subtitle = '') {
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

        // Layout tipo suite: logo a la izquierda + título dorado + subtítulo cian
        const logoSize = isStory ? 120 : 88;
        const logoX = isStory ? 38 : 30;
        const logoY = Math.round((headerH - logoSize) / 2);

        if (brandLogoImg) {
            ctx.save();
            ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
            ctx.shadowBlur = isStory ? 18 : 12;
            ctx.drawImage(brandLogoImg, logoX, logoY, logoSize, logoSize);
            ctx.restore();
        }

        const textX = logoX + logoSize + (isStory ? 22 : 18);
        const centerY = Math.round(headerH / 2);
        const isSolucion = (subtitle || '').indexOf('Solución') !== -1;

        ctx.save();
        ctx.fillStyle = '#ffd100';
        ctx.font = `900 ${isStory ? 52 : 38}px "Outfit", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
        ctx.shadowBlur = isStory ? 14 : 10;
        ctx.fillText('CRUCIGRAMA JUGÓN', textX, centerY - (isStory ? 6 : 5));
        ctx.restore();

        if (subtitle) {
            ctx.save();
            ctx.fillStyle = isSolucion ? '#f59e0b' : '#00c2a8';
            ctx.font = `700 ${isStory ? 23 : 18}px "Outfit", sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(subtitle, textX, centerY + (isStory ? 30 : 24));
            ctx.restore();
        }

        ctx.restore();
    }

    // ── Insignia de Categoría (estilo suite) ─────────────────────────────────
    function drawCategoryBadge(ctx, canvasW, badgeY, categoryLabel, isVertical = false) {
        const labelToUse = (categoryLabel && categoryLabel.trim()) ? categoryLabel.trim() : 'JUEGO DE MESA';
        const catText = `🏷️ CATEGORÍA: ${labelToUse.toUpperCase()}`;
        ctx.save();
        // En 1:1 la insignia no debe invadir el QR (izquierda) ni el logo BLACK (derecha)
        const maxBadgeW = isVertical ? (canvasW - 60) : (canvasW - 440);
        const padX = isVertical ? 48 : 34;
        let fontSize = isVertical ? 24 : 18;
        ctx.font = `bold ${fontSize}px "Outfit", sans-serif`;
        let textWidth = ctx.measureText(catText).width;
        if (textWidth + padX > maxBadgeW && textWidth > 0) {
            fontSize = Math.max(12, Math.floor(fontSize * ((maxBadgeW - padX) / textWidth)));
            ctx.font = `bold ${fontSize}px "Outfit", sans-serif`;
            textWidth = ctx.measureText(catText).width;
        }
        const badgeW = Math.min(maxBadgeW, textWidth + padX);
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

    // ── Pie Corporativo ──────────────────────────────────────────────────────
    function drawFooter(ctx, canvasW, canvasH, aspectRatio, qrImg = null, blackLogoImg = null) {
        const isVertical = (aspectRatio === '9:16');
        const footerH = isVertical ? 260 : 140;
        const footerY = canvasH - footerH;

        ctx.save();

        // Fondo del pie
        ctx.fillStyle = 'rgba(10, 4, 20, 0.96)';
        ctx.fillRect(0, footerY, canvasW, footerH);

        // Línea superior dorada
        ctx.fillStyle = 'rgba(255, 209, 0, 0.45)';
        ctx.fillRect(0, footerY, canvasW, 2);

        // 1. Tarjeta QR grande a la izquierda (solapada sobre el pie)
        const qrCardW = isVertical ? 230 : 125;
        const qrCardH = isVertical ? 230 : 125;
        const qrCardX = isVertical ? 22 : 14;
        const qrCardY = isVertical ? (footerY - 105) : (footerY + 2);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#ffffff';
        drawRoundRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, isVertical ? 20 : 16);
        ctx.fill();
        ctx.restore();

        if (qrImg && qrImg.complete && qrImg.naturalWidth > 0) {
            const qrMargin = isVertical ? 8 : 6;
            const maxW = qrCardW - (qrMargin * 2);
            const maxH = qrCardH - (qrMargin * 2);
            const qrAspect = qrImg.naturalWidth / qrImg.naturalHeight;
            let dW = maxW, dH = maxW / qrAspect;
            if (dH > maxH) { dH = maxH; dW = maxH * qrAspect; }
            const dX = qrCardX + qrMargin + (maxW - dW) / 2;
            const dY = qrCardY + qrMargin + (maxH - dH) / 2;
            ctx.drawImage(qrImg, dX, dY, dW, dH);
        }

        // 2. Texto central tipo suite
        const centerCenterX = isVertical ? Math.round(canvasW / 2) : Math.round(canvasW / 2 + (qrCardW / 4) + 10);

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = isVertical ? '900 28px "Outfit", sans-serif' : '900 22px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = 'rgba(255, 209, 0, 0.45)';
        ctx.shadowBlur = 10;
        ctx.fillText('📸 ¡SÍGUENOS en INSTAGRAM!', centerCenterX, footerY + (isVertical ? 48 : 38));
        ctx.restore();

        ctx.save();
        ctx.fillStyle = '#00c2a8';
        ctx.font = isVertical ? '700 16px "Outfit", sans-serif' : '700 14px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧩 Juego creado en Crucigrama Jugón — ¡Crea los tuyos!', centerCenterX, footerY + (isVertical ? 92 : 66));
        ctx.restore();

        // 3. Logo BLACK grande a la derecha + "Sistema creado por"
        const blackLogoSize = isVertical ? 95 : 80;
        const rightCenterX = isVertical ? (canvasW - 110) : (canvasW - 115);
        const qrCardBaseY = isVertical ? (qrCardY + qrCardH) : (canvasH - 8);

        if (blackLogoImg && blackLogoImg.complete && blackLogoImg.naturalWidth > 0) {
            const logoAspect = blackLogoImg.naturalWidth / blackLogoImg.naturalHeight;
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
            ctx.drawImage(blackLogoImg, logoX, logoDrawY, logoW, logoH);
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

    // ── Insignia de Creador (estilo suite) ───────────────────────────────────
    // Se dibuja debajo de la categoría y se centra en la franja libre a la
    // derecha del QR, para no taparse con el código.
    function drawCreatorBadge(ctx, canvasW, creatorBadgeY, creatorName, creatorIg, aspectRatio) {
        const isVertical = (aspectRatio === '9:16');
        const cleanIg = String(creatorIg || '').trim().replace(/^@+/, '');
        const name = String(creatorName || '').trim();

        let creatorText = '';
        if (cleanIg && name) {
            creatorText = `👤 Desafío creado por ${name} (@${cleanIg})`;
        } else if (cleanIg) {
            creatorText = `👤 Desafío creado por @${cleanIg}`;
        } else if (name) {
            creatorText = `👤 Desafío creado por ${name}`;
        }
        if (!creatorText) return;

        const badgeH = isVertical ? 62 : 46;

        // El QR ocupa el extremo izquierdo del pie: la insignia se centra en la
        // franja libre que queda a su derecha.
        const qrRightEdge = isVertical ? (22 + 230) : (14 + 190);
        const leftLimit = qrRightEdge + (isVertical ? 20 : 26);
        // En 1:1 se reserva la columna del logo BLACK del lado derecho
        const rightLimit = isVertical ? (canvasW - 30) : (canvasW - 200);
        const availableW = Math.max(280, rightLimit - leftLimit);

        ctx.save();
        const padX = isVertical ? 28 : 22;
        const maxTextW = availableW - (padX * 2);
        let fontSize = isVertical ? 30 : 22;
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        let textW = ctx.measureText(creatorText).width;
        if (textW > maxTextW && textW > 0) {
            fontSize = Math.max(14, Math.floor(fontSize * (maxTextW / textW)));
            ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
            textW = ctx.measureText(creatorText).width;
        }

        const badgeW = Math.min(availableW, Math.max(isVertical ? 560 : 440, textW + (padX * 2)));
        const badgeX = leftLimit + Math.round((availableW - badgeW) / 2);
        const centerX = badgeX + (badgeW / 2);

        ctx.shadowColor = 'rgba(255, 209, 0, 0.35)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(30, 18, 50, 0.92)';
        drawRoundRect(ctx, badgeX, creatorBadgeY, badgeW, badgeH, isVertical ? 18 : 14);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.7)';
        ctx.lineWidth = isVertical ? 2.5 : 2;
        ctx.stroke();

        ctx.fillStyle = '#ffd100';
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(creatorText, centerX, creatorBadgeY + (badgeH / 2) + 1);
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

    // ── Tarjeta 6 (rediseño): panel con insignias numeradas, estilo suite ─────
    // Mismo lenguaje visual que mosaicobg / conceptox5bg: panel redondeado
    // translúcido, borde dorado, título con glow y filas con badge por pista.
    function renderCluesPanelCard(ctx, canvasW, canvasH, gridData, headerH, footerY, contentBottomY = 0) {
        function getLines(text, maxWidth) {
            const words = String(text || '').split(' ');
            const lines = [];
            let line = '';
            for (let i = 0; i < words.length; i++) {
                const testLine = line + words[i] + ' ';
                if (ctx.measureText(testLine).width > maxWidth && line !== '') {
                    lines.push(line.trim());
                    line = words[i] + ' ';
                } else {
                    line = testLine;
                }
            }
            if (line.trim() !== '') lines.push(line.trim());
            // Tope de 3 lineas por pista en la tarjeta ampliada (con elipsis)
            if (lines.length > 3) {
                lines.length = 3;
                lines[2] = lines[2].trim() + '…';
            }
            return lines.length ? lines : [''];
        }

        const GOLD = '#ffd100';
        const CYAN = '#00c2a8';
        const LINE_H = 22;

        const panelX = 26;
        const panelY = headerH + 22;
        const panelW = canvasW - (panelX * 2);
        const panelBottomY = (contentBottomY && (contentBottomY - panelY) > 220) ? contentBottomY : footerY;
        const panelH = panelBottomY - panelY - 22;
        const innerPad = 22;
        const colGap = 18;
        const colW = (panelW - (innerPad * 2) - colGap) / 2;
        const bottomLimit = panelY + panelH - 18;

        ctx.save();
        ctx.textBaseline = 'alphabetic';

        // Panel base
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;
        drawRoundRect(ctx, panelX, panelY, panelW, panelH, 14);
        ctx.fillStyle = 'rgba(25, 15, 48, 0.92)';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        drawRoundRect(ctx, panelX, panelY, panelW, panelH, 14);
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.38)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Título con glow
        ctx.textAlign = 'center';
        ctx.font = '900 26px "Outfit", sans-serif';
        ctx.fillStyle = GOLD;
        ctx.shadowColor = 'rgba(255, 209, 0, 0.55)';
        ctx.shadowBlur = 8;
        ctx.fillText('📋 PISTAS DEL CRUCIGRAMA', canvasW / 2, panelY + 44);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(panelX + innerPad, panelY + 62);
        ctx.lineTo(panelX + panelW - innerPad, panelY + 62);
        ctx.stroke();

        const columns = [
            { x: panelX + innerPad, label: '▶ HORIZONTALES', list: gridData.cluesAcross || [] },
            { x: panelX + innerPad + colW + colGap, label: '▶ VERTICALES', list: gridData.cluesDown || [] }
        ];

        for (const col of columns) {
            ctx.textAlign = 'left';
            ctx.font = '900 18px "Outfit", sans-serif';
            ctx.fillStyle = CYAN;
            ctx.fillText(col.label, col.x, panelY + 92);

            ctx.strokeStyle = 'rgba(0, 194, 168, 0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(col.x, panelY + 102);
            ctx.lineTo(col.x + colW, panelY + 102);
            ctx.stroke();

            if (!col.list.length) {
                ctx.font = '600 14px "Outfit", sans-serif';
                ctx.fillStyle = '#64748b';
                ctx.fillText('Sin pistas en esta dirección', col.x, panelY + 128);
                continue;
            }

            const textX = col.x + 46;
            const textW = colW - 52;
            ctx.font = '600 18px "Outfit", sans-serif';
            const altoTotal = col.list.reduce(function (acc, clue) {
                return acc + Math.max(24, getLines(clue.clue || '(sin pista)', textW).length * LINE_H);
            }, 0);
            const separacion = Math.min(44, Math.max(14, Math.floor(((bottomLimit - (panelY + 126)) - altoTotal) / (col.list.length + 1))));
            let y = panelY + 126;
            let idx = 0;

            for (const clue of col.list) {
                ctx.font = '600 18px "Outfit", sans-serif';
                const lines = getLines(clue.clue || '(sin pista)', textW);
                const rowH = Math.max(24, lines.length * LINE_H);

                if (y + rowH > bottomLimit) {
                    ctx.font = 'italic 600 14px "Outfit", sans-serif';
                    ctx.fillStyle = GOLD;
                    ctx.fillText('… más pistas en la publicación completa', col.x, y + 14);
                    break;
                }

                // Banda alternada para legibilidad
                if (idx % 2 === 0) {
                    drawRoundRect(ctx, col.x, y - 16, colW, rowH + 12, 8);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
                    ctx.fill();
                }

                // Insignia numerada
                drawRoundRect(ctx, col.x + 8, y - 15, 30, 22, 6);
                ctx.fillStyle = GOLD;
                ctx.fill();
                ctx.textAlign = 'center';
                ctx.font = '900 14px "Outfit", sans-serif';
                ctx.fillStyle = '#0a0614';
                ctx.fillText(String(clue.number != null ? clue.number : '•'), col.x + 23, y + 1);
                ctx.textAlign = 'left';

                // Texto de la pista
                ctx.font = '600 18px "Outfit", sans-serif';
                ctx.fillStyle = '#e6edf7';
                let lineY = y;
                for (const ln of lines) {
                    ctx.fillText(ln, textX, lineY);
                    lineY += LINE_H;
                }

                y = y + rowH + separacion;
                idx++;
            }
        }

        ctx.restore();
    }

    // ── Medición del Panel de Pistas Permanente (Tarjetas 1-5) ────────────────
    // Calcula el alto reservado del panel ANTES de dimensionar la cuadrícula,
    // para que las pistas nunca le roben legibilidad a las casillas.
    function measureCluesPanel(ctx, gridData, canvasW, isVertical) {
        const fontPx = isVertical ? 22 : 20;
        const lineH = Math.round(fontPx * 1.3);
        const panelPadX = 34;
        const titleH = isVertical ? 70 : 62;
        const colLabelH = isVertical ? 44 : 38;
        const rowGap = isVertical ? 12 : 10;
        const maxLines = 2;
        const badgeW = 40;

        const across = (gridData && gridData.cluesAcross) || [];
        const down = (gridData && gridData.cluesDown) || [];
        const twoCols = across.length > 0 && down.length > 0;
        const innerW = canvasW - (panelPadX * 2);
        const colGap = twoCols ? 26 : 0;
        const colW = twoCols ? (innerW - colGap) / 2 : innerW;
        const textW = colW - badgeW - 12;

        ctx.save();
        ctx.font = '600 ' + fontPx + 'px "Outfit", sans-serif';
        const countLines = function (list) {
            let total = 0;
            for (const clue of list) {
                const words = String((clue && clue.clue) || '(sin pista)').split(' ');
                let lines = 1;
                let line = '';
                for (const word of words) {
                    const test = line + word + ' ';
                    if (ctx.measureText(test).width > textW && line) {
                        lines++;
                        line = word + ' ';
                    } else {
                        line = test;
                    }
                }
                total += Math.min(lines, maxLines) * lineH + rowGap;
            }
            return total;
        };
        const contentH = Math.max(countLines(across), countLines(down));
        ctx.restore();

        const needed = titleH + colLabelH + contentH + 24;
        const panelH = Math.max(isVertical ? 320 : 280, Math.min(needed, isVertical ? 470 : 420));
        return {
            panelH: panelH, fontPx: fontPx, lineH: lineH, panelPadX: panelPadX,
            titleH: titleH, colLabelH: colLabelH, rowGap: rowGap, maxLines: maxLines,
            badgeW: badgeW, twoCols: twoCols, colGap: colGap, colW: colW,
            textW: textW, innerW: innerW
        };
    }

    // ── Renderizado del Panel de Pistas Permanente (Tarjetas 1-5) ──────────────
    // Dibuja el panel enmarcado dentro de la zona reservada por measureCluesPanel.
    function renderCluesZoneCard(ctx, canvasW, panelY, pm, gridData, isVertical) {
        const panelX = pm.panelPadX;
        const panelW = pm.innerW;
        const panelH = pm.panelH;

        ctx.save();
        // Marco exclusivo: fondo oscuro translúcido + borde dorado redondeado
        drawRoundRect(ctx, panelX, panelY, panelW, panelH, 18);
        ctx.fillStyle = 'rgba(18, 8, 34, 0.88)';
        ctx.fill();
        ctx.strokeStyle = '#ffd100';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Título del panel con glow dorado
        ctx.shadowColor = 'rgba(255, 209, 0, 0.5)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffd100';
        ctx.font = '800 ' + (isVertical ? 27 : 24) + 'px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📋 PISTAS DEL CRUCIGRAMA', canvasW / 2, panelY + pm.titleH / 2 + 6);
        ctx.shadowBlur = 0;

        const across = (gridData && gridData.cluesAcross) || [];
        const down = (gridData && gridData.cluesDown) || [];
        const columns = pm.twoCols
            ? [
                { label: '▶ HORIZONTALES', list: across, x: panelX + 18 },
                { label: '▶ VERTICALES', list: down, x: panelX + 18 + pm.colW + pm.colGap }
            ]
            : [{
                label: across.length > 0 ? '▶ HORIZONTALES' : '▶ VERTICALES',
                list: across.length > 0 ? across : down,
                x: panelX + 18
            }];

        const bottomLimit = panelY + panelH - 14;

        for (const col of columns) {
            // Etiqueta de columna en cian
            ctx.fillStyle = '#00c2a8';
            ctx.font = '800 ' + (isVertical ? 21 : 19) + 'px "Outfit", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(col.label, col.x, panelY + pm.titleH + pm.colLabelH / 2 + 2);

            let y = panelY + pm.titleH + pm.colLabelH;
            let truncated = false;
            for (const clue of col.list) {
                const num = String((clue && clue.number) || '');
                const text = String((clue && clue.clue) || '(sin pista)');
                ctx.font = '600 ' + pm.fontPx + 'px "Outfit", sans-serif';
                // Envolver en palabras reales, tope de pm.maxLines líneas
                const words = text.split(' ');
                const lines = [];
                let line = '';
                for (const word of words) {
                    const test = line + word + ' ';
                    if (ctx.measureText(test).width > pm.textW && line) {
                        lines.push(line.trim());
                        line = word + ' ';
                    } else {
                        line = test;
                    }
                }
                lines.push(line.trim());
                const shown = lines.slice(0, pm.maxLines);
                const rowH = shown.length * pm.lineH;
                if (y + rowH > bottomLimit) { truncated = true; break; }

                // Badge morado idéntico al color de los números de casilla (D3)
                const badgeW = pm.badgeW - 10;
                const badgeH = pm.lineH;
                drawRoundRect(ctx, col.x, y, badgeW, badgeH, 8);
                ctx.fillStyle = '#7b3bc6';
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.font = '800 ' + (pm.fontPx - 2) + 'px "Outfit", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(num, col.x + badgeW / 2, y + badgeH / 2 + 1);

                // Texto de la pista (máx. 2 líneas con elipsis)
                ctx.fillStyle = '#e6edf7';
                ctx.font = '600 ' + pm.fontPx + 'px "Outfit", sans-serif';
                ctx.textAlign = 'left';
                for (let i = 0; i < shown.length; i++) {
                    let txt = shown[i];
                    if (i === shown.length - 1 && lines.length > pm.maxLines) txt += '…';
                    ctx.fillText(txt, col.x + pm.badgeW, y + pm.lineH / 2 + i * pm.lineH);
                }
                y += rowH + pm.rowGap;
            }
            if (truncated) {
                ctx.fillStyle = 'rgba(230, 237, 247, 0.72)';
                ctx.font = 'italic 600 ' + (pm.fontPx - 2) + 'px "Outfit", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText('… más pistas en la Tarjeta 6', col.x, Math.min(y + 10, bottomLimit));
            }
        }
        ctx.restore();
    }

    // ── Función Principal Generadora de las 6 Tarjetas ────────────────────────
    async function generateAllCards(engineResult, options = {}) {
        const {
            creatorName = 'Comunidad',
            creatorIg = 'amigosjugonesymas',
            aspectRatio = '4:5', // '4:5' (1080x1350) o '9:16' (1080x1920)
            category = '',
            subtitle = ''
        } = options;

        const isVertical = (aspectRatio === '9:16');
        const canvasW = 1080;
        const canvasH = isVertical ? 1920 : 1350;
        const headerH = isVertical ? 160 : 140;
        const footerH = isVertical ? 260 : 120;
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

        // Insignias apiladas sobre el pie: categoría ARRIBA y creador ABAJO
        // (la zona superior queda libre para la cuadrícula de casillas)
        const categoryBadgeH = isVertical ? 50 : 38;
        const creatorBadgeH = isVertical ? 62 : 46;
        const footerGap = isVertical ? 30 : 14;
        const stackGap = isVertical ? 16 : 10;
        const creatorBadgeY = footerY - footerGap - creatorBadgeH;
        const categoryBadgeY = creatorBadgeY - stackGap - categoryBadgeH;
        // Borde superior del área de juego: justo debajo del header
        const topBoundary = headerH + (isVertical ? 25 : 20);
        // Borde inferior del área de juego: por encima de la insignia de categoría
        const bottomBoundary = categoryBadgeY - (isVertical ? 24 : 18);

        // Panel de pistas permanentes (Tarjetas 1-5): se mide UNA sola vez antes
        // del loop para que el panel no "baile" entre tarjetas y la cuadrícula
        // reciba siempre exactamente el espacio restante.
        const ctxMedida = document.createElement('canvas').getContext('2d');
        const panelMetrics = measureCluesPanel(ctxMedida, engineResult, canvasW, isVertical);
        const panelGap = isVertical ? 18 : 14;
        const panelY = bottomBoundary - panelMetrics.panelH;
        const gridBottomY = panelY - panelGap;

        const generatedCards = [];

        for (let cfg of cardsConfig) {
            const canvas = document.createElement('canvas');
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');

            // Fondo general
            ctx.fillStyle = '#0a0614';
            ctx.fillRect(0, 0, canvasW, canvasH);

            // Decoración tipo suite (glow sutil)
            ctx.save();
            ctx.fillStyle = 'rgba(0, 194, 168, 0.12)';
            ctx.beginPath();
            ctx.arc(isVertical ? 900 : 850, isVertical ? 240 : 140, isVertical ? 340 : 260, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 209, 0, 0.08)';
            ctx.beginPath();
            ctx.arc(isVertical ? 180 : 140, isVertical ? 1680 : 860, isVertical ? 350 : 250, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Cabecera fija: "CRUCIGRAMA JUGÓN"
            drawHeader(ctx, canvasW, headerH, brandLogoImg, cfg.subtitle || '');

            // Insignia de Categoría (arriba del creador, ambas sobre el pie)
            if (category && category.trim()) {
                drawCategoryBadge(ctx, canvasW, categoryBadgeY, category, isVertical);
            }

            // Pie, logo y creador (la insignia queda debajo de la categoría)
            drawFooter(ctx, canvasW, canvasH, aspectRatio, brandQRImg, brandBlackLogoImg);
            drawCreatorBadge(ctx, canvasW, creatorBadgeY, creatorName, creatorIg, aspectRatio);

            // Área central para cuadrícula o pistas
            const maxGridW = canvasW - (isVertical ? 100 : 80);
            const maxGridH = Math.max(300, (cfg.type === 'pistas' ? bottomBoundary : gridBottomY) - topBoundary);

            if (cfg.type === 'pistas') {
                // Tarjeta 6: panel de pistas, termina por encima de las insignias
                renderCluesPanelCard(ctx, canvasW, canvasH, engineResult, headerH, footerY, bottomBoundary);
            } else {
                // Calcular tamaño de grilla centrada (rectangular)
                const cols = engineResult.width || 1;
                const rows = engineResult.height || 1;
                const gap = 10;
                const cellW = maxGridW / cols;
                const cellH = maxGridH / rows;
                const cellSize = Math.min(cellW, cellH);
                const totalGridW = cols * cellSize + (cols - 1) * gap;
                const totalGridH = rows * cellSize + (rows - 1) * gap;
                const gridStartX = Math.round((canvasW - totalGridW) / 2);
                const gridTopY = topBoundary + Math.round((maxGridH - totalGridH) / 2);

                renderCrosswordGrid(ctx, engineResult, gridStartX, gridTopY, totalGridW, totalGridH, cfg.type);

                // Panel de pistas permanente: idéntico en las Tarjetas 1-5 (autocontenidas)
                renderCluesZoneCard(ctx, canvasW, panelY, panelMetrics, engineResult, isVertical);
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

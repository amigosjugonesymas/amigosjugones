/**
 * GeekStoriesBG — Motor Gráfico de Tarjetas Canvas HD
 * Generador visual de ciclo asíncrono con rondas y votación por reacciones.
 * Diseñado según la piel oficial: fondo navy profundo, acento dorado #FFD100,
 * marco de imagen redondeado con badge REVELADO, caja de texto críptico con «»,
 * caja verde de veredicto, botones de votación con emojis y cierre de marca.
 */

(function () {
    'use strict';

    const COLOR_BG = '#060a1f';
    const COLOR_GOLD = '#FFD100';
    const COLOR_GOLD_BORDER = '#f59e0b';
    const COLOR_CYAN = '#38bdf8';
    const COLOR_ORANGE = '#fb923c';
    const COLOR_VERDICT_BG = 'rgba(6, 78, 59, 0.72)';
    const COLOR_VERDICT_BORDER = '#10b981';
    const COLOR_BOX_BG = 'rgba(15, 23, 42, 0.88)';

    function createCanvas(width, height) {
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        return c;
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + w - radius, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
        ctx.lineTo(x + w, y + h - radius);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        ctx.lineTo(x + radius, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    function wrapText(ctx, text, maxWidth) {
        if (!text) return [];
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        words.forEach(word => {
            const testLine = currentLine ? currentLine + ' ' + word : word;
            if (ctx.measureText(testLine).width > maxWidth && currentLine) {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        });
        if (currentLine) lines.push(currentLine);
        return lines;
    }

    // -------------------------------------------------------------------------
    // Primitivas de Diseño Compartidas
    // -------------------------------------------------------------------------

    function drawBackground(ctx, w, h) {
        // Fondo base navy profundo
        ctx.fillStyle = COLOR_BG;
        ctx.fillRect(0, 0, w, h);

        // Resplandor radial dorado sutil superior izquierdo
        const rad1 = ctx.createRadialGradient(w * 0.15, h * 0.12, 0, w * 0.15, h * 0.12, w * 0.55);
        rad1.addColorStop(0, 'rgba(255, 209, 0, 0.12)');
        rad1.addColorStop(1, 'transparent');
        ctx.fillStyle = rad1;
        ctx.fillRect(0, 0, w, h);

        // Resplandor radial fucsia/magenta sutil inferior derecho
        const rad2 = ctx.createRadialGradient(w * 0.85, h * 0.75, 0, w * 0.85, h * 0.75, w * 0.6);
        rad2.addColorStop(0, 'rgba(217, 70, 239, 0.08)');
        rad2.addColorStop(1, 'transparent');
        ctx.fillStyle = rad2;
        ctx.fillRect(0, 0, w, h);

        // Gradiente vertical para dar profundidad
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(255,255,255,0.02)');
        grad.addColorStop(0.5, 'transparent');
        grad.addColorStop(1, 'rgba(0,0,0,0.4)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }

    function drawHeader(ctx, w, h, variant, brandLogo) {
        const isStory = (h > w);
        const topY = isStory ? 70 : 44;
        const logoSize = isStory ? 84 : 72;
        const logoX = 54;

        if (brandLogo && brandLogo.naturalWidth > 0) {
            ctx.drawImage(brandLogo, logoX, topY, logoSize, logoSize);
        }

        const textX = logoX + logoSize + 18;
        // Título principal en dorado 900
        ctx.font = '900 38px Outfit, sans-serif';
        ctx.fillStyle = COLOR_GOLD;
        ctx.textAlign = 'left';
        ctx.fillText('GEEKSTORIES', textX, topY + 34);

        // Subtítulo según variante
        ctx.font = '600 17px Outfit, sans-serif';
        if (variant === 'solution') {
            ctx.fillStyle = COLOR_ORANGE;
            ctx.fillText('🏆 ¡Solución Revelada! — Amigos Jugones', textX, topY + 62);
        } else {
            ctx.fillStyle = COLOR_CYAN;
            ctx.fillText('🕵️ Historias de deducción por hitos — Amigos Jugones', textX, topY + 62);
        }

        // Línea divisoria dorada sutil
        const lineY = topY + logoSize + 16;
        const lineGrad = ctx.createLinearGradient(logoX, 0, w - logoX, 0);
        lineGrad.addColorStop(0, 'rgba(255, 209, 0, 0.65)');
        lineGrad.addColorStop(0.8, 'rgba(255, 209, 0, 0.2)');
        lineGrad.addColorStop(1, 'transparent');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(logoX, lineY);
        ctx.lineTo(w - logoX, lineY);
        ctx.stroke();

        return lineY + 16;
    }

    function drawCategoryPill(ctx, w, y, category) {
        if (!category) return y;
        const text = '🏷️ CATEGORÍA: ' + category.toUpperCase();
        ctx.font = '800 16px Outfit, sans-serif';
        const tw = ctx.measureText(text).width;
        const padX = 22;
        const pillW = tw + padX * 2;
        const pillH = 34;
        const pillX = (w - pillW) / 2;

        drawRoundedRect(ctx, pillX, y, pillW, pillH, pillH / 2);
        ctx.fillStyle = 'rgba(10, 6, 24, 0.7)';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = COLOR_GOLD_BORDER;
        ctx.stroke();

        ctx.fillStyle = COLOR_GOLD;
        ctx.textAlign = 'center';
        ctx.fillText(text, w / 2, y + 23);

        return y + pillH + 14;
    }

    function drawFramedImage(ctx, img, box, options) {
        const { x, y, w, h } = box;
        const radius = 22;
        const revealed = options && options.revealed;

        ctx.save();
        drawRoundedRect(ctx, x, y, w, h, radius);
        ctx.clip();

        if (img && img.naturalWidth > 0) {
            // Recorte tipo object-fit cover
            const imgAspect = img.naturalWidth / img.naturalHeight;
            const boxAspect = w / h;
            let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
            if (imgAspect > boxAspect) {
                sw = img.naturalHeight * boxAspect;
                sx = (img.naturalWidth - sw) / 2;
            } else {
                sh = img.naturalWidth / boxAspect;
                sy = (img.naturalHeight - sh) / 2;
            }
            ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
        } else {
            // Avatar / Silueta genérica dibujada (detective en sala oscura)
            ctx.fillStyle = '#0a1024';
            ctx.fillRect(x, y, w, h);

            // Ventana / marco interior de luz fría tenue
            const innerGrad = ctx.createLinearGradient(x, y, x, y + h);
            innerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
            innerGrad.addColorStop(1, 'rgba(10, 16, 36, 0.95)');
            ctx.fillStyle = innerGrad;
            ctx.fillRect(x + 10, y + 10, w - 20, h - 20);

            // Silueta de cabeza y hombros en gris azulado oscuro
            ctx.fillStyle = '#1e293b';
            const centerX = x + w / 2;
            const centerY = y + h * 0.45;
            // Cabeza
            ctx.beginPath();
            ctx.arc(centerX, centerY - 25, 34, 0, Math.PI * 2);
            ctx.fill();
            // Hombros
            ctx.beginPath();
            ctx.ellipse(centerX, centerY + 55, 75, 45, 0, 0, Math.PI, false);
            ctx.fill();

            // Lámpara cenital sutil
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(centerX - 35, y + 18, 70, 4);
        }

        ctx.restore();

        // Borde dorado redondeado
        drawRoundedRect(ctx, x, y, w, h, radius);
        ctx.strokeStyle = COLOR_GOLD_BORDER;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Badge "🟡 REVELADO" si aplica
        if (revealed) {
            const badgeW = 120;
            const badgeH = 28;
            const badgeX = x + 12;
            const badgeY = y + 12;
            drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 14);
            ctx.fillStyle = 'rgba(255, 209, 0, 0.92)';
            ctx.fill();
            ctx.fillStyle = '#000000';
            ctx.font = '900 13px Outfit, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🟡 REVELADO', badgeX + badgeW / 2, badgeY + 19);
        }

        return y + h + 14;
    }

    function drawRiddleBox(ctx, w, y, text, options) {
        const paddingX = 54;
        const boxW = w - paddingX * 2;
        const innerPadX = 26;
        const innerPadY = 18;
        const textMaxW = boxW - innerPadX * 2;

        let fontSize = (options && options.fontSize) || 18;
        let lineHeight = Math.round(fontSize * 1.45);
        ctx.font = `500 ${fontSize}px Outfit, sans-serif`;

        const quoted = text ? `«${text.trim()}»` : '';
        let lines = wrapText(ctx, quoted, textMaxW);

        // Si excede cierta altura, escala hacia abajo suavemente
        const maxAllowedH = (options && options.maxH) || 180;
        let boxH = lines.length * lineHeight + innerPadY * 2;
        if (boxH > maxAllowedH && fontSize > 15) {
            fontSize = 15;
            lineHeight = 22;
            ctx.font = `500 ${fontSize}px Outfit, sans-serif`;
            lines = wrapText(ctx, quoted, textMaxW);
            boxH = lines.length * lineHeight + innerPadY * 2;
        }

        // Último recurso anti-desborde: recortar líneas con elipsis
        if (boxH > maxAllowedH) {
            while (lines.length && boxH > maxAllowedH) {
                lines.pop();
                boxH = lines.length * lineHeight + innerPadY * 2;
            }
            if (lines.length) {
                lines[lines.length - 1] = truncateToWidth(ctx, lines[lines.length - 1] + '…', textMaxW);
            }
        }

        const boxX = paddingX;

        drawRoundedRect(ctx, boxX, y, boxW, boxH, 16);
        ctx.fillStyle = COLOR_BOX_BG;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
        ctx.stroke();

        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'left';
        let curY = y + innerPadY + fontSize;
        lines.forEach(line => {
            ctx.fillText(line, boxX + innerPadX, curY);
            curY += lineHeight;
        });

        return y + boxH + 14;
    }

    function drawFooter(ctx, w, h, creatorData, assets) {
        const { name, ig } = creatorData || {};
        const { brandQR, brandBlackLogo } = assets || {};

        const isVertical = h > w;
        const footerH = isVertical ? 260 : 140;
        const footerY = h - footerH;

        ctx.save();

        // Fondo del pie
        ctx.fillStyle = 'rgba(10, 4, 20, 0.96)';
        ctx.fillRect(0, footerY, w, footerH);

        // Línea superior dorada
        ctx.fillStyle = 'rgba(255, 209, 0, 0.45)';
        ctx.fillRect(0, footerY, w, 2);

        // 1. Tarjeta QR grande a la izquierda (estilo suite oficial)
        const qrCardW = isVertical ? 230 : 190;
        const qrCardH = isVertical ? 230 : 190;
        const qrCardX = isVertical ? 22 : 14;
        const qrCardY = isVertical ? (footerY - 105) : (h - qrCardH - 8);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#ffffff';
        drawRoundedRect(ctx, qrCardX, qrCardY, qrCardW, qrCardH, isVertical ? 20 : 16);
        ctx.fill();
        ctx.restore();

        if (brandQR && brandQR.naturalWidth > 0) {
            const qrMargin = isVertical ? 8 : 6;
            const maxW = qrCardW - (qrMargin * 2);
            const maxH = qrCardH - (qrMargin * 2);
            const qrAspect = brandQR.naturalWidth / brandQR.naturalHeight;
            let dW = maxW, dH = maxW / qrAspect;
            if (dH > maxH) { dH = maxH; dW = maxH * qrAspect; }
            const dX = qrCardX + qrMargin + (maxW - dW) / 2;
            const dY = qrCardY + qrMargin + (maxH - dH) / 2;
            ctx.drawImage(brandQR, dX, dY, dW, dH);
        }

        // Subtítulo del QR
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.font = isVertical ? '800 13px "Outfit", sans-serif' : '800 11px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('AMIGOSJUGONESYMAS', qrCardX + (qrCardW / 2), qrCardY + qrCardH + (isVertical ? 18 : 14));
        ctx.restore();

        // 2. Texto central tipo suite
        const centerCenterX = isVertical ? Math.round(w / 2) : Math.round(w / 2 + (qrCardW / 4) + 10);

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
        ctx.fillStyle = '#e879f9';
        ctx.font = isVertical ? '700 16px "Outfit", sans-serif' : '700 14px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧠 Juego creado en Geekstories — ¡Crea los tuyos!', centerCenterX, footerY + (isVertical ? 92 : 66));
        ctx.restore();

        // 3. Logo BLACK grande a la derecha + "Sistema creado por"
        const blackLogoSize = isVertical ? 95 : 92;
        const rightCenterX = isVertical ? (w - 110) : (w - 115);
        const qrCardBaseY = qrCardY + qrCardH;

        if (brandBlackLogo && brandBlackLogo.naturalWidth > 0) {
            const actualAspect = brandBlackLogo.naturalWidth / brandBlackLogo.naturalHeight;
            const logoW = Math.round(blackLogoSize * actualAspect);
            const logoH = blackLogoSize;
            const logoX = rightCenterX - Math.round(logoW / 2);
            const logoDrawY = qrCardBaseY - logoH;

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
            ctx.shadowBlur = 12;
            ctx.drawImage(brandBlackLogo, logoX, logoDrawY, logoW, logoH);
            ctx.restore();

            ctx.save();
            ctx.fillStyle = '#94a3b8';
            ctx.font = isVertical ? '600 14px "Outfit", sans-serif' : '600 12px "Outfit", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Sistema creado por', rightCenterX, logoDrawY - 6);
            ctx.restore();
        }

        ctx.restore();
    }

    // -------------------------------------------------------------------------
    // Bloques Específicos por Tipo de Tarjeta
    // -------------------------------------------------------------------------

    function truncateToWidth(ctx, text, maxWidth) {
        if (!text) return '';
        if (ctx.measureText(text).width <= maxWidth) return text;
        let t = text;
        while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) {
            t = t.slice(0, -1);
        }
        return t + '…';
    }

    function drawVerdictBox(ctx, w, y, verdict) {
        const padX = 54;
        const boxW = w - padX * 2;
        const innerPadX = 26;
        const innerPadY = 18;
        const textMaxW = boxW - innerPadX * 2;

        const optA = verdict.optA || {};
        const optB = verdict.optB || {};
        const correct = verdict.correct === 'B' ? optB : optA;
        const wrong = verdict.correct === 'B' ? optA : optB;

        const correctReaction = verdict.correct === 'B' ? '❤️' : '👍';
        const wrongReaction = verdict.correct === 'B' ? '👍' : '❤️';
        const line1 = `✅ VEREDICTO RONDA ${verdict.r}: ¡Acertaron los que votaron ${correctReaction} ${(correct.label || '').toUpperCase()}! Los que eligieron ${wrongReaction} ${(wrong.label || '').toUpperCase()} no le atinaron.`;

        ctx.font = '600 16px Outfit, sans-serif';
        const lines = wrapText(ctx, line1, textMaxW);
        const lineHeight = 24;
        let boxH = lines.length * lineHeight + innerPadY * 2;

        let noteLines = [];
        if (verdict.note) {
            ctx.font = '500 14px Outfit, sans-serif';
            noteLines = wrapText(ctx, verdict.note, textMaxW);
            boxH += noteLines.length * 20 + 8;
        }

        const boxX = padX;
        drawRoundedRect(ctx, boxX, y, boxW, boxH, 16);
        ctx.fillStyle = COLOR_VERDICT_BG;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = COLOR_VERDICT_BORDER;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.font = '600 16px Outfit, sans-serif';
        ctx.fillStyle = '#d1fae5';
        let curY = y + innerPadY + 16;
        lines.forEach(line => {
            ctx.fillText(line, boxX + innerPadX, curY);
            curY += lineHeight;
        });

        if (noteLines.length) {
            ctx.font = '500 14px Outfit, sans-serif';
            ctx.fillStyle = '#a7f3d0';
            curY += 4;
            noteLines.forEach(line => {
                ctx.fillText(line, boxX + innerPadX, curY);
                curY += 20;
            });
        }

        return y + boxH + 14;
    }

    function drawOptionButton(ctx, x, y, w, h, opt, reaction) {
        drawRoundedRect(ctx, x, y, w, h, 18);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = COLOR_GOLD_BORDER;
        ctx.stroke();

        // Etiqueta blanca bold (1 línea, truncada si es muy larga)
        ctx.font = '800 22px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        const label = truncateToWidth(ctx, (opt.label || '').toUpperCase(), w - 20);
        ctx.fillText(label, x + w / 2, y + 46);

        // Reacciona con mejor tamaño y separación visible
        ctx.font = '700 16px Outfit, sans-serif';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`Reacciona ${reaction}`, x + w / 2, y + h - 16);
    }

    function drawQuestionBlock(ctx, w, y, round, r, N) {
        const padX = 54;
        const boxW = w - padX * 2;
        const innerPadX = 26;
        const textMaxW = boxW - innerPadX * 2;

        // Título dorado centrado
        const title = `¿${round.question}? · RONDA ${r} DE ${N}`;
        ctx.font = '900 24px Outfit, sans-serif';
        const titleLines = wrapText(ctx, title, textMaxW);
        const titleLH = 30;
        const titleH = titleLines.length * titleLH;

        // Botones A/B
        const btnGap = 18;
        const btnW = (boxW - btnGap) / 2;
        const btnH = 104;
        const btnY = y + titleH + 16;
        const totalH = titleH + 16 + btnH;

        // Dibujar título
        ctx.font = '900 24px Outfit, sans-serif';
        ctx.fillStyle = COLOR_GOLD;
        ctx.textAlign = 'center';
        let ty = y + 24;
        titleLines.forEach(line => {
            ctx.fillText(line, w / 2, ty);
            ty += titleLH;
        });

        drawOptionButton(ctx, padX, btnY, btnW, btnH, round.optA, '👍');
        drawOptionButton(ctx, padX + btnW + btnGap, btnY, btnW, btnH, round.optB, '❤️');

        return y + totalH + 14;
    }

    function drawClosingBlock(ctx, w, y, opts) {
        const padX = 54;
        const boxW = w - padX * 2;
        const innerPadX = 28;
        const innerPadY = 22;
        const textMaxW = boxW - innerPadX * 2;

        const revealTime = opts.revealTime || '--:--';

        const lines = [
            '🧠 YA TIENES TODAS LAS PIEZAS',
            'Deja tu ÚNICA teoría en el chat',
            `La respuesta se revela a las ${revealTime} hrs`
        ];

        ctx.font = '700 20px Outfit, sans-serif';
        const lineH = 30;
        const boxH = lines.length * lineH + innerPadY * 2;

        const boxX = padX;
        drawRoundedRect(ctx, boxX, y, boxW, boxH, 18);
        ctx.fillStyle = 'rgba(120, 53, 15, 0.55)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = COLOR_GOLD;
        ctx.stroke();

        ctx.textAlign = 'center';
        let curY = y + innerPadY + 22;
        lines.forEach((line, i) => {
            if (i === 0) {
                ctx.font = '900 24px Outfit, sans-serif';
                ctx.fillStyle = COLOR_GOLD;
            } else {
                ctx.font = '600 18px Outfit, sans-serif';
                ctx.fillStyle = '#fef3c7';
            }
            ctx.fillText(line, w / 2, curY);
            curY += lineH;
        });

        return y + boxH + 14;
    }

    function drawSolutionBlock(ctx, w, y, opts) {
        const padX = 54;
        const boxW = w - padX * 2;
        const innerPadX = 28;
        const innerPadY = 22;
        const textMaxW = boxW - innerPadX * 2;

        const answer = (opts.answer || '').toUpperCase();
        const explanation = opts.explanation || '';

        const prefix = '💡 MISTERIO RESUELTO:';
        ctx.font = '900 26px Outfit, sans-serif';
        const prefixW = ctx.measureText(prefix).width;
        const answerW = ctx.measureText(answer).width;
        const titleFits = (prefixW + 12 + answerW) <= textMaxW;

        // Explicación
        ctx.font = '500 17px Outfit, sans-serif';
        const expLines = wrapText(ctx, explanation, textMaxW);
        const expLH = 26;

        let boxH = innerPadY * 2 + 30;
        if (titleFits) {
            boxH += 34;
        } else {
            boxH += 68;
        }
        if (expLines.length) {
            boxH += expLines.length * expLH + 18;
        }

        const boxX = padX;
        drawRoundedRect(ctx, boxX, y, boxW, boxH, 18);
        ctx.fillStyle = COLOR_VERDICT_BG;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = COLOR_VERDICT_BORDER;
        ctx.stroke();

        let curY = y + innerPadY + 26;
        if (titleFits) {
            const totalW = prefixW + 12 + answerW;
            const startX = w / 2 - totalW / 2;
            ctx.textAlign = 'left';
            ctx.font = '900 26px Outfit, sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(prefix, startX, curY);
            ctx.fillStyle = COLOR_GOLD;
            ctx.fillText(answer, startX + prefixW + 12, curY);
            curY += 38;
        } else {
            ctx.textAlign = 'center';
            ctx.font = '900 26px Outfit, sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(prefix, w / 2, curY);
            curY += 34;
            ctx.fillStyle = COLOR_GOLD;
            ctx.fillText(answer, w / 2, curY);
            curY += 36;
        }

        if (expLines.length) {
            ctx.font = '500 17px Outfit, sans-serif';
            ctx.fillStyle = '#e2e8f0';
            ctx.textAlign = 'center';
            curY += 4;
            expLines.forEach(line => {
                ctx.fillText(line, w / 2, curY);
                curY += expLH;
            });
        }

        return y + boxH + 14;
    }

    // -------------------------------------------------------------------------
    // Composición de Tarjetas (N+2)
    // -------------------------------------------------------------------------

    function drawCreatorBadge(ctx, canvasW, canvasH, aspectRatio = '1:1', creatorData) {
        const isVertical = aspectRatio === '9:16';
        const footerH = isVertical ? 260 : 140;
        const footerY = canvasH - footerH;

        const { name, ig } = creatorData || {};
        const cleanIg = (ig || '').replace(/^@+/, '').trim();
        const creatorName = (name || '').trim();

        let creatorText = '';
        if (cleanIg && creatorName) {
            creatorText = `👤 Desafío creado por ${creatorName} (@${cleanIg})`;
        } else if (cleanIg) {
            creatorText = `👤 Desafío creado por @${cleanIg}`;
        } else if (creatorName) {
            creatorText = `👤 Desafío creado por ${creatorName}`;
        }

        if (!creatorText) return;

        const fontSize = isVertical ? 22 : 16;
        const badgeH = isVertical ? 46 : 36;

        ctx.save();
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        const textMetrics = ctx.measureText(creatorText);
        const badgeW = Math.min(canvasW - 108, Math.max(400, textMetrics.width + 48));
        const badgeX = (canvasW - badgeW) / 2;

        const qrCardY = isVertical ? (footerY - 105) : (canvasH - 190 - 8);
        const badgeY = qrCardY - badgeH - 14;

        ctx.shadowColor = 'rgba(255, 209, 0, 0.35)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(30, 18, 50, 0.92)';
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 14);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 209, 0, 0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffd100';
        ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 6;
        ctx.fillText(creatorText, canvasW / 2, badgeY + badgeH / 2 + Math.round(fontSize * 0.35));
        ctx.restore();
    }

    function getContentBottom(h) {
        return h - 140 - 55; // footerTop - margen de la píldora de autoría
    }

    function renderRoundCard(cfg, data, r) {
        const w = cfg.width;
        const h = cfg.height;
        const isStory = h > w;
        const canvas = createCanvas(w, h);
        const ctx = canvas.getContext('2d');

        drawBackground(ctx, w, h);

        let y = drawHeader(ctx, w, h, 'round', data.assets && data.assets.logo);
        y = drawCategoryPill(ctx, w, y, data.category);

        // La imagen con la explicación se mantiene siempre en todas las tarjetas excepto en la respuesta
        const imgH = isStory ? 640 : 250;
        const cycleDisplay = data.images.cycle || (data.assets && data.assets.avatarGenerico) || null;
        y = drawFramedImage(ctx, cycleDisplay, { x: 54, y, w: w - 108, h: imgH }, { revealed: false });

        y = drawRiddleBox(ctx, w, y, data.riddle, { maxH: isStory ? 260 : 150 });

        // Veredicto de la ronda anterior
        if (r > 1) {
            const prev = data.rounds[r - 2];
            y = drawVerdictBox(ctx, w, y, {
                r: r - 1,
                optA: prev.optA,
                optB: prev.optB,
                correct: prev.correct,
                note: prev.note
            });
        }

        y = drawQuestionBlock(ctx, w, y, data.rounds[r - 1], r, data.rounds.length);

        drawCreatorBadge(ctx, w, h, isStory ? '9:16' : '1:1', data.creator);
        drawFooter(ctx, w, h, data.creator, data.assets);

        canvas._geekOverflow = y > getContentBottom(h);
        return canvas;
    }

    function renderClosingCard(cfg, data) {
        const w = cfg.width;
        const h = cfg.height;
        const isStory = h > w;
        const canvas = createCanvas(w, h);
        const ctx = canvas.getContext('2d');

        drawBackground(ctx, w, h);

        let y = drawHeader(ctx, w, h, 'closing', data.assets && data.assets.logo);
        y = drawCategoryPill(ctx, w, y, data.category);

        // La imagen con la explicación se mantiene también en la tarjeta de cierre
        const imgH = isStory ? 640 : 250;
        const cycleDisplay = data.images.cycle || (data.assets && data.assets.avatarGenerico) || null;
        y = drawFramedImage(ctx, cycleDisplay, { x: 54, y, w: w - 108, h: imgH }, { revealed: false });

        y = drawRiddleBox(ctx, w, y, data.riddle, { maxH: isStory ? 260 : 150 });

        // Veredicto de la última ronda
        const last = data.rounds[data.rounds.length - 1];
        y = drawVerdictBox(ctx, w, y, {
            r: data.rounds.length,
            optA: last.optA,
            optB: last.optB,
            correct: last.correct,
            note: last.note
        });

        y = drawClosingBlock(ctx, w, y, {
            revealTime: data.revealTime,
            window: data.revealWindow
        });

        drawCreatorBadge(ctx, w, h, isStory ? '9:16' : '1:1', data.creator);
        drawFooter(ctx, w, h, data.creator, data.assets);

        canvas._geekOverflow = y > getContentBottom(h);
        return canvas;
    }

    function renderSolutionCard(cfg, data) {
        const w = cfg.width;
        const h = cfg.height;
        const isStory = h > w;
        const canvas = createCanvas(w, h);
        const ctx = canvas.getContext('2d');

        drawBackground(ctx, w, h);

        let y = drawHeader(ctx, w, h, 'solution', data.assets && data.assets.logo);
        y = drawCategoryPill(ctx, w, y, data.category);

        // Imagen de solución con badge REVELADO
        const imgH = isStory ? 640 : 250;
        y = drawFramedImage(ctx, data.images.solution, { x: 54, y, w: w - 108, h: imgH }, { revealed: true });

        y = drawRiddleBox(ctx, w, y, data.riddle, { maxH: isStory ? 260 : 150 });

        y = drawSolutionBlock(ctx, w, y, {
            answer: data.answer,
            explanation: data.explanation
        });

        drawCreatorBadge(ctx, w, h, isStory ? '9:16' : '1:1', data.creator);
        drawFooter(ctx, w, h, data.creator, data.assets);

        canvas._geekOverflow = y > getContentBottom(h);
        return canvas;
    }

    // Exponer API global
    window.GEEK_CARDS = {
        COLOR_BG,
        COLOR_GOLD,
        COLOR_GOLD_BORDER,
        COLOR_CYAN,
        COLOR_ORANGE,
        COLOR_VERDICT_BG,
        COLOR_VERDICT_BORDER,
        COLOR_BOX_BG,
        createCanvas,
        drawRoundedRect,
        wrapText,
        truncateToWidth,
        drawBackground,
        drawHeader,
        drawCategoryPill,
        drawFramedImage,
        drawRiddleBox,
        drawFooter,
        drawVerdictBox,
        drawQuestionBlock,
        drawClosingBlock,
        drawSolutionBlock,
        renderRoundCard,
        renderClosingCard,
        renderSolutionCard
    };
})();

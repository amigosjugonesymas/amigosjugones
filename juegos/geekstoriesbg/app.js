/**
 * GeekStoriesBG AMIGOS JUGONES — Application Logic
 * Story Card HD Canvas Generator for WhatsApp & Social Media
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const storyTitleInput = document.getElementById('storyTitleInput');
    const storyContentInput = document.getElementById('storyContentInput');
    const categoryInput = document.getElementById('categoryInput');
    const creatorNameInput = document.getElementById('creatorNameInput');
    const creatorIgInput = document.getElementById('creatorIgInput');
    const tagsInput = document.getElementById('tagsInput');

    // Mood Controls
    const toggleMoodBtn = document.getElementById('toggleMoodBtn');
    const moodContainer = document.getElementById('moodContainer');
    const moodSelectInput = document.getElementById('moodSelectInput');

    // Format Controls
    const cardOptionSquare = document.getElementById('cardOptionSquare');
    const cardOptionStory = document.getElementById('cardOptionStory');

    // General Controls
    const generateBtn = document.getElementById('generateBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('resultsSection');
    const cardsGrid = document.getElementById('cardsGrid');
    const downloadAllBtn = document.getElementById('downloadAllBtn');

    // State
    let generatedResults = [];
    let isMoodVisible = false;
    let brandLogoImg = null;
    let brandQRImg = null;
    let brandBlackLogoImg = null;

    // --------------------------------------------------------------------------
    // Asset Loading
    // --------------------------------------------------------------------------

    function loadAsset(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    }

    async function initAssets() {
        try {
            brandLogoImg = await loadAsset('assets/logo.png');
            brandQRImg = await loadAsset('assets/amigosjugonesymas_qr.png');
            brandBlackLogoImg = await loadAsset('assets/logo_black.png');
            console.log('[GeekStoriesBG] Assets cargados correctamente.');
        } catch (e) {
            console.warn('[GeekStoriesBG] Error cargando assets:', e);
        }
    }

    initAssets();

    // --------------------------------------------------------------------------
    // Toggle Mood Section
    // --------------------------------------------------------------------------

    if (toggleMoodBtn) {
        toggleMoodBtn.addEventListener('click', () => {
            isMoodVisible = !isMoodVisible;
            moodContainer.classList.toggle('hidden', !isMoodVisible);
            toggleMoodBtn.textContent = isMoodVisible
                ? '❌ Ocultar Estado de Ánimo / Mood'
                : '😊 Agregar Estado de Ánimo / Mood (Opcional)';
        });
    }

    // --------------------------------------------------------------------------
    // Format Selection
    // --------------------------------------------------------------------------

    if (cardOptionSquare) {
        cardOptionSquare.addEventListener('click', () => {
            cardOptionSquare.querySelector('input').checked = true;
            cardOptionSquare.classList.add('active');
            cardOptionStory.classList.remove('active');
        });
    }

    if (cardOptionStory) {
        cardOptionStory.addEventListener('click', () => {
            cardOptionStory.querySelector('input').checked = true;
            cardOptionStory.classList.add('active');
            cardOptionSquare.classList.remove('active');
        });
    }

    // --------------------------------------------------------------------------
    // Form Validation
    // --------------------------------------------------------------------------

    function validateForm() {
        const title = storyTitleInput.value.trim();
        const content = storyContentInput.value.trim();
        const name = creatorNameInput.value.trim();
        const ig = creatorIgInput.value.trim();
        return title.length > 0 && content.length > 0 && name.length > 0 && ig.length > 0;
    }

    function updateGenerateButton() {
        const valid = validateForm();
        generateBtn.disabled = !valid;
        if (regenerateBtn && !regenerateBtn.classList.contains('hidden')) {
            regenerateBtn.disabled = !valid;
        }
    }

    [storyTitleInput, storyContentInput, creatorNameInput, creatorIgInput].forEach(input => {
        if (input) {
            input.addEventListener('input', updateGenerateButton);
        }
    });

    // --------------------------------------------------------------------------
    // Canvas Drawing Helpers
    // --------------------------------------------------------------------------

    function createCanvas(width, height) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function wrapText(ctx, text, maxWidth, lineHeight) {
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

    // --------------------------------------------------------------------------
    // Card Generation
    // --------------------------------------------------------------------------

    function generateCards() {
        const title = storyTitleInput.value.trim();
        const content = storyContentInput.value.trim();
        const category = categoryInput.value.trim();
        const name = creatorNameInput.value.trim();
        const ig = creatorIgInput.value.trim();
        const tags = tagsInput.value.trim();
        const mood = moodSelectInput ? moodSelectInput.value : '';
        const aspectRatio = document.querySelector('input[name="aspectRatio"]:checked')?.value || '1:1';

        const configs = {
            '1:1': { width: 1000, height: 1000, label: 'Cuadrado 1:1' },
            '9:16': { width: 1080, height: 1920, label: 'Vertical 9:16' }
        };

        const config = configs[aspectRatio];
        generatedResults = [];

        // Card 1: Question/Preview Card
        const canvas1 = createCanvas(config.width, config.height);
        const ctx1 = canvas1.getContext('2d');
        drawStoryCard(ctx1, config.width, config.height, {
            type: 'preview',
            title, content, category, name, ig, tags, mood
        }, config);
        generatedResults.push({
            canvas: canvas1,
            filename: `GeekStories_${slugify(title)}.png`,
            label: 'Tarjeta de Historia'
        });

        showResults();
    }

    function slugify(text) {
        return text
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .substring(0, 30);
    }

    function drawStoryCard(ctx, w, h, data, config) {
        const { title, content, category, name, ig, tags, mood, type } = data;

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#0a0614');
        grad.addColorStop(0.5, '#120822');
        grad.addColorStop(1, '#0a0614');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Subtle radial glow
        const radGrad = ctx.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.3, w * 0.6);
        radGrad.addColorStop(0, 'rgba(217, 70, 239, 0.1)');
        radGrad.addColorStop(1, 'transparent');
        ctx.fillStyle = radGrad;
        ctx.fillRect(0, 0, w, h);

        // Border
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.32)';
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 30);
        ctx.stroke();

        // Top accent bar
        const accentGrad = ctx.createLinearGradient(0, 0, w, 0);
        accentGrad.addColorStop(0, '#d946ef');
        accentGrad.addColorStop(1, '#ffd100');
        ctx.fillStyle = accentGrad;
        drawRoundedRect(ctx, 30, 30, w - 60, 6, 3);
        ctx.fill();

        let yPos = 80;
        const padding = 60;
        const maxTextWidth = w - padding * 2;

        // Logo
        if (brandLogoImg && brandLogoImg.naturalWidth > 0) {
            const logoH = type === 'preview' ? 60 : 50;
            const logoW = logoH * (brandLogoImg.naturalWidth / brandLogoImg.naturalHeight);
            const logoX = (w - logoW) / 2;
            ctx.drawImage(brandLogoImg, logoX, yPos, logoW, logoH);
            yPos += logoH + 20;
        }

        // Category badge
        if (category) {
            ctx.font = '600 24px Outfit, sans-serif';
            const catWidth = ctx.measureText(category).width;
            const badgePad = 20;
            const badgeY = yPos - 24;
            const badgeH = 40;

            ctx.fillStyle = 'rgba(255, 209, 0, 0.12)';
            ctx.strokeStyle = 'rgba(255, 209, 0, 0.5)';
            ctx.lineWidth = 2;
            drawRoundedRect(ctx, (w - catWidth - badgePad * 2) / 2, badgeY, catWidth + badgePad * 2, badgeH, 20);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffd100';
            ctx.textAlign = 'center';
            ctx.fillText(category, w / 2, yPos + 4);
            yPos += badgeH + 30;
        }

        // Title
        ctx.font = '800 ' + (type === 'preview' ? 52 : 42) + 'px Outfit, sans-serif';
        ctx.fillStyle = '#ffd100';
        ctx.textAlign = 'left';
        const titleLines = wrapText(ctx, title, maxTextWidth, 60);
        titleLines.forEach(line => {
            ctx.fillText(line, padding, yPos);
            yPos += 60;
        });
        yPos += 30;

        // Divider
        const divGrad = ctx.createLinearGradient(padding, 0, w - padding, 0);
        divGrad.addColorStop(0, 'rgba(255, 209, 0, 0.55)');
        divGrad.addColorStop(1, 'transparent');
        ctx.strokeStyle = divGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padding, yPos);
        ctx.lineTo(w - padding, yPos);
        ctx.stroke();
        yPos += 40;

        // Content
        ctx.font = '400 32px Outfit, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        const contentLines = wrapText(ctx, content, maxTextWidth, 42);
        contentLines.forEach(line => {
            ctx.fillText(line, padding, yPos);
            yPos += 42;
        });
        yPos += 30;

        // Tags
        if (tags) {
            const tagList = tags.split(',').map(t => t.trim()).filter(t => t);
            if (tagList.length > 0) {
                ctx.font = '600 24px Outfit, sans-serif';
                tagList.forEach(tag => {
                    const tagText = '#' + tag;
                    const tagW = ctx.measureText(tagText).width;
                    const tagPad = 14;

                    ctx.fillStyle = 'rgba(123, 59, 198, 0.2)';
                    ctx.strokeStyle = 'rgba(123, 59, 198, 0.5)';
                    ctx.lineWidth = 1.5;
                    drawRoundedRect(ctx, padding, yPos - 22, tagW + tagPad * 2, 34, 17);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = '#c084fc';
                    ctx.fillText(tagText, padding + tagPad, yPos + 4);
                    yPos += 44;
                });
                yPos += 10;
            }
        }

        // Footer area
        const footerY = h - 140;

        // Footer divider
        const fDivGrad = ctx.createLinearGradient(padding, 0, w - padding, 0);
        fDivGrad.addColorStop(0, 'transparent');
        fDivGrad.addColorStop(1, 'rgba(217, 70, 239, 0.35)');
        ctx.strokeStyle = fDivGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padding, footerY);
        ctx.lineTo(w - padding, footerY);
        ctx.stroke();

        // Creator info
        ctx.font = '700 26px Outfit, sans-serif';
        ctx.fillStyle = '#ffd100';
        ctx.textAlign = 'left';
        ctx.fillText('👤 ' + name, padding, footerY + 40);

        // Instagram
        ctx.font = '500 24px Outfit, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillText('📸 ' + ig, padding, footerY + 75);

        // QR Code (bottom right)
        if (brandQRImg && brandQRImg.naturalWidth > 0) {
            const qrSize = 80;
            const qrX = w - padding - qrSize;
            const qrY = footerY + 10;
            ctx.fillStyle = '#ffffff';
            drawRoundedRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 10);
            ctx.fill();
            ctx.drawImage(brandQRImg, qrX, qrY, qrSize, qrSize);
        }

        // Bottom branding
        ctx.textAlign = 'center';
        ctx.font = '500 20px Outfit, sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillText('GeekStoriesBG — Amigos Jugones', w / 2, h - 30);
    }

    // --------------------------------------------------------------------------
    // Results Display
    // --------------------------------------------------------------------------

    function showResults() {
        loader.classList.add('hidden');
        resultsSection.classList.remove('hidden');
        regenerateBtn.classList.remove('hidden');
        regenerateBtn.disabled = false;

        cardsGrid.innerHTML = generatedResults.map((result, index) => `
      <div class="result-card" data-index="${index}">
        <div class="card-image-wrap">
          <img src="${result.canvas.toDataURL('image/png')}" alt="${result.label}" class="card-img">
        </div>
        <div class="card-body">
          <div class="card-info">
            <div class="card-title">${result.label}</div>
            <div class="card-filename">${result.filename}</div>
          </div>
          <a href="${result.canvas.toDataURL('image/png')}" download="${result.filename}" class="btn-download-card">
            📥 Descargar PNG
          </a>
        </div>
      </div>
    `).join('');

        downloadAllBtn.onclick = () => {
            generatedResults.forEach(result => {
                const link = document.createElement('a');
                link.href = result.canvas.toDataURL('image/png');
                link.download = result.filename;
                link.click();
            });
        };
    }

    // --------------------------------------------------------------------------
    // Event Listeners
    // --------------------------------------------------------------------------

    if (generateBtn) {
        generateBtn.addEventListener('click', () => {
            loader.classList.remove('hidden');
            resultsSection.classList.add('hidden');
            requestAnimationFrame(() => {
                setTimeout(generateCards, 100);
            });
        });
    }

    if (regenerateBtn) {
        regenerateBtn.addEventListener('click', () => {
            loader.classList.remove('hidden');
            resultsSection.classList.add('hidden');
            requestAnimationFrame(() => {
                setTimeout(generateCards, 100);
            });
        });
    }

    // Set current year in footer
    const currentYearEl = document.getElementById('currentYear');
    if (currentYearEl) {
        currentYearEl.textContent = new Date().getFullYear();
    }
});

/**
 * CrucigramaBG - Prototipo inicial (etapa HTML) con editor en vivo
 * amigojugones.com
 *
 * Renderizador HTML. Consume:
 *  - `words.js`  -> normalización y datos de ejemplo
 *  - `engine.js` -> motor lógico (posiciones, cruces, numeración)
 * Este archivo NO contiene reglas de colocación.
 */

document.addEventListener('DOMContentLoaded', () => {
    const statusMessage = document.getElementById('status-message');
    const boardElement = document.getElementById('crossword-board');
    const cluesAcross = document.getElementById('clues-across');
    const cluesDown = document.getElementById('clues-down');
    const toggleBtn = document.getElementById('toggleSolutionPreviewBtn');

    const wordForm = document.getElementById('crosswordForm');
    const wordInput = document.getElementById('wordInput');
    const clueInput = document.getElementById('clueInput');
    const editorHint = document.getElementById('editorHint');
    const wordList = document.getElementById('wordList');
    const resetBtn = document.getElementById('resetWordsBtn');
    const clearBtn = document.getElementById('clearWordsBtn');
    const addWordBtn = document.getElementById('addWordBtn');

    const data = window.CrucigramaBGData;
    const engine = window.CrucigramaBGEngine;

    if (!data || !engine) {
        if (statusMessage) {
            statusMessage.textContent = 'Error: faltan módulos (words.js / engine.js).';
        }
        return;
    }

    // Estado en vivo del editor: el juego nace limpio, sin datos de ejemplo.
    let currentRaw = [];

    const MAX_WORDS = 7;
    const MAX_WORD_LEN = 20;
    const MAX_CLUE_LEN = 90;

    function escapeHtml(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&')
            .replace(/</g, '<')
            .replace(/>/g, '>')
            .replace(/"/g, '"');
    }

    function setHint(message, isWarning) {
        if (!editorHint) return;
        editorHint.textContent = message;
        editorHint.classList.toggle('editor-hint-warning', !!isWarning);
    }

    function renderWordList() {
        const counterBadge = document.getElementById('wordsCounterBadge');
        if (counterBadge) {
            counterBadge.textContent = currentRaw.length + ' / ' + MAX_WORDS + (currentRaw.length === 1 ? ' palabra' : ' palabras');
        }
        if (!wordList) return;
        if (!currentRaw.length) {
            wordList.innerHTML = '<li class="word-chip-item word-chip-empty"><em>Sin palabras todavía. Escribe la primera arriba o usa "Palabras de Ejemplo".</em></li>';
            return;
        }
        wordList.innerHTML = currentRaw.map((w, index) => {
            const normalized = data.normalizeAnswer(w.answer);
            const label = normalized || w.answer || '—';
            const clue = (w.clue || '').trim() || '(sin pista)';
            return '<li class="word-chip-item">' +
                '<span class="word-chip-badge">Pista ' + (index + 1) + '</span>' +
                '<span class="word-chip-info">' +
                '<span class="word-chip-term">' + escapeHtml(label) + '</span>' +
                '<span class="word-chip-clue">' + escapeHtml(clue) + '</span>' +
                '</span>' +
                '<span class="word-chip-len">' + (normalized ? normalized.length : 0) + '</span>' +
                '<button type="button" class="btn-remove-chip word-remove" data-index="' + index +
                '" aria-label="Quitar ' + escapeHtml(label) + '" title="Quitar palabra">🗑️</button>' +
                '</li>';
        }).join('');
    }

    function renderBoard(result) {
        if (!boardElement) return;
        const { grid, width, height } = result;
        if (!grid || !grid.length || !width) {
            boardElement.innerHTML = '<p class="status-message">Agrega al menos una palabra para armar el crucigrama.</p>';
            return;
        }

        const wrapper = document.createElement('div');
        wrapper.className = 'grid-wrapper';
        wrapper.style.gridTemplateColumns = 'repeat(' + width + ', 38px)';

        for (let r = 0; r < height; r++) {
            for (let c = 0; c < width; c++) {
                const cell = grid[r][c];
                const el = document.createElement('div');
                el.className = 'cell ' + (cell.isActive ? 'cell-active' : 'cell-blocked');
                if (cell.isActive) {
                    if (cell.number != null) {
                        const num = document.createElement('span');
                        num.className = 'cell-number';
                        num.textContent = cell.number;
                        el.appendChild(num);
                    }
                    const letter = document.createElement('span');
                    letter.className = 'cell-letter';
                    letter.textContent = cell.letter;
                    el.appendChild(letter);
                }
                wrapper.appendChild(el);
            }
        }
        boardElement.innerHTML = '';
        boardElement.appendChild(wrapper);
    }

    function renderClues(result) {
        const across = result.cluesAcross || [];
        const down = result.cluesDown || [];

        const clueHtml = function (list, emptyLabel) {
            if (!list.length) return '<li class="clue-row clue-row-empty"><em>' + emptyLabel + '</em></li>';
            return list.map(function (c) {
                const len = (c.answer || '').length;
                return '<li class="clue-row">' +
                    '<span class="clue-num">' + (c.number != null ? c.number : '•') + '</span>' +
                    '<span class="clue-text">' + escapeHtml(c.clue || '(sin pista)') + '</span>' +
                    '<span class="clue-len">' + len + '</span>' +
                    '</li>';
            }).join('');
        };

        if (cluesAcross) cluesAcross.innerHTML = clueHtml(across, 'Sin pistas horizontales');
        if (cluesDown) cluesDown.innerHTML = clueHtml(down, 'Sin pistas verticales');
    }

    function renderStatus(result, warnings) {
        if (!statusMessage) return;
        const placed = result.placedWords.length;
        const unplaced = result.unplacedWords.length;
        let text;
        if (!result.grid || !result.grid.length) {
            text = 'Sin palabras todavía. Escribe una palabra y su pista para comenzar.';
        } else if (result.isComplete) {
            text = 'Crucigrama generado: ' + placed + ' palabras colocadas (' +
                result.width + 'x' + result.height + ').';
        } else {
            text = 'Crucigrama parcial: ' + placed + ' colocadas, ' + unplaced +
                ' sin colocar (' + result.width + 'x' + result.height + ').';
        }
        const allWarnings = (warnings || []).concat(result.warnings || []);
        if (allWarnings.length) {
            text += ' Avisos: ' + allWarnings.join(' ');
        }
        statusMessage.textContent = text;
    }

    function renderAll() {
        const built = data.buildInitialWords(currentRaw);
        const result = engine.generateCrossword(built.words);
        renderWordList();
        renderBoard(result);
        renderClues(result);
        renderStatus(result, built.warnings);
    }

    function setSolutionVisible(visible) {
        document.body.classList.toggle('hide-solution', !visible);
        if (toggleBtn) {
            toggleBtn.textContent = visible ? 'Ocultar solución' : 'Mostrar solución';
        }
    }

    function addWord() {
        const answerRaw = String(wordInput ? wordInput.value : '').trim();
        const clueRaw = String(clueInput ? clueInput.value : '').trim();
        const normalized = data.normalizeAnswer(answerRaw);

        if (!normalized) {
            setHint('La palabra está vacía o tiene solo signos. Escribe letras (A-Z).', true);
            if (wordInput) wordInput.focus();
            return;
        }
        if (normalized.length < 2) {
            setHint('La palabra debe tener al menos 2 letras.', true);
            if (wordInput) wordInput.focus();
            return;
        }
        if (normalized.length > MAX_WORD_LEN) {
            setHint('La palabra "' + normalized + '" tiene ' + normalized.length + ' letras. Máximo ' + MAX_WORD_LEN + ' para que el tablero se vea bien.', true);
            if (wordInput) wordInput.focus();
            return;
        }
        if (clueRaw.length > MAX_CLUE_LEN) {
            setHint('La pista es muy larga (' + clueRaw.length + ' caracteres). Máximo ' + MAX_CLUE_LEN + '. Acórtala para que se lea en la tarjeta.', true);
            if (clueInput) clueInput.focus();
            return;
        }
        if (currentRaw.length >= MAX_WORDS) {
            setHint('Máximo ' + MAX_WORDS + ' palabras por crucigrama. Quita alguna para agregar otra.', true);
            return;
        }
        const exists = currentRaw.some((w) => data.normalizeAnswer(w.answer) === normalized);
        if (exists) {
            setHint('La palabra "' + normalized + '" ya está en la lista.', true);
            if (wordInput) wordInput.focus();
            return;
        }

        currentRaw.push({
            id: 'w' + String(Date.now()).slice(-6) + String(currentRaw.length),
            answer: answerRaw,
            clue: clueRaw
        });

        if (wordInput) wordInput.value = '';
        if (clueInput) clueInput.value = '';
        setHint(clueRaw
            ? 'Palabra "' + normalized + '" agregada. El crucigrama se actualizó.'
            : 'Palabra "' + normalized + '" agregada sin pista (puedes agregarla luego).', !clueRaw);

        renderAll();
        if (wordInput) wordInput.focus();
    }

    if (wordForm) {
        wordForm.addEventListener('submit', (event) => {
            event.preventDefault();
            addWord();
        });
    }

    if (addWordBtn) {
        addWordBtn.addEventListener('click', () => {
            addWord();
        });
    }

    if (wordList) {
        wordList.addEventListener('click', (event) => {
            const target = event.target;
            if (!target || !target.classList || !target.classList.contains('word-remove')) return;
            const index = Number(target.getAttribute('data-index'));
            if (!Number.isInteger(index) || index < 0 || index >= currentRaw.length) return;
            const removed = currentRaw[index];
            currentRaw.splice(index, 1);
            setHint('Palabra "' + data.normalizeAnswer(removed.answer) + '" quitada.', false);
            renderAll();
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            currentRaw = (data.rawWords || []).slice(0, MAX_WORDS).map((w) => ({
                id: w.id,
                answer: w.answer,
                clue: w.clue
            }));
            setHint('Cargadas las palabras de ejemplo de la demo.', false);
            renderAll();
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            currentRaw = [];
            setHint('Lista vaciada. Escribe tu primera palabra.', false);
            renderAll();
        });
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            const visible = document.body.classList.contains('hide-solution');
            setSolutionVisible(visible);
        });
    }

    // Integración de generación de tarjetas y nombres protegidos
    const generateBtn = document.getElementById('generateBtn');
    const regenerateBtn = document.getElementById('regenerateBtn');
    const clearAllBtn = document.getElementById('clearAllBtn');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('resultsSection');
    const previewSection = document.getElementById('previewSection');
    const cardsGrid = document.getElementById('cardsGrid');
    const downloadAllBtn = document.getElementById('downloadAllBtn');
    const creatorNameInput = document.getElementById('creatorNameInput');
    const creatorIgInput = document.getElementById('creatorIgInput');
    const challengeTitleInput = document.getElementById('challengeTitleInput');
    const copyTemplateBtn = document.getElementById('copyTemplateBtn');
    const instagramTemplateBox = document.getElementById('instagramTemplate');

    const protectedModal = document.getElementById('protectedNameModal');
    const protectedPassInput = document.getElementById('protectedPassInput');
    const protectedSubmitBtn = document.getElementById('protectedConfirmBtn');
    const protectedCancelBtn = document.getElementById('protectedCancelBtn');
    const protectedPassError = document.getElementById('protectedPassError');
    const protectedNameDetected = document.getElementById('protectedNameDetected');

    // Marcas registradas: cualquier coincidencia parcial se considera suplantación.
    let PROTECTED_BRANDS = ['amigosjugonesymas', 'amigosjugones'];
    let PROTECTED_NICKS = ['black', 'jessy'];
    let PROTECTED_PHRASES = [];
    const PROTECTED_MIN_NICK_EXTRA = 3; // letras extra pegadas que ya lo hacen distinto
    let pendingGenerationCallback = null;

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

    function normalizeForProtection(str) {
        return String(str || '')
            .toLowerCase()
            .trim()
            .replace(/^@+/, '')
            .replace(/[.\-_]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function matchesProtectedValue(value) {
        const norm = normalizeForProtection(value);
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

    function getProtectedDetectedName() {
        const nameVal = (creatorNameInput ? creatorNameInput.value : '').trim();
        const igVal = (creatorIgInput ? creatorIgInput.value : '').trim().replace(/^@+/, '');
        if (!nameVal && !igVal) return null;
        if (!matchesProtectedValue(nameVal) && !matchesProtectedValue(igVal)) return null;
        return nameVal || ('@' + igVal);
    }

    function hideProtectedModal() {
        if (!protectedModal) return;
        protectedModal.style.display = 'none';
        protectedModal.classList.add('hidden');
        if (protectedPassInput) protectedPassInput.value = '';
        if (protectedPassError) protectedPassError.classList.add('hidden');
    }

    function showProtectedModal(detectedName, callback) {
        if (!protectedModal) return;
        pendingGenerationCallback = callback;
        if (protectedNameDetected) {
            protectedNameDetected.textContent = detectedName || '@amigosjugones';
        }
        if (protectedPassError) protectedPassError.classList.add('hidden');
        if (protectedPassInput) protectedPassInput.value = '';

        protectedModal.style.display = 'flex';
        protectedModal.classList.remove('hidden');
        if (protectedPassInput) protectedPassInput.focus();
    }

    async function verifyProtectedPass() {
        const pass = protectedPassInput ? protectedPassInput.value : '';
        if (!pass) return;
        if (protectedSubmitBtn) protectedSubmitBtn.disabled = true;
        try {
            const resp = await fetch('/api/juegos/validar-clave', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: pass })
            });
            const result = await resp.json();
            if (result && result.ok) {
                hideProtectedModal();
                if (typeof pendingGenerationCallback === 'function') {
                    pendingGenerationCallback();
                }
                pendingGenerationCallback = null;
            } else {
                if (protectedPassError) {
                    protectedPassError.textContent = '❌ ' + (result.error || 'Contraseña incorrecta.');
                    protectedPassError.classList.remove('hidden');
                } else {
                    alert('Contraseña incorrecta para nombre protegido.');
                }
                if (protectedPassInput) protectedPassInput.focus();
            }
        } catch (err) {
            if (protectedPassError) {
                protectedPassError.textContent = '❌ Error de conexión al verificar clave.';
                protectedPassError.classList.remove('hidden');
            }
        } finally {
            if (protectedSubmitBtn) protectedSubmitBtn.disabled = false;
        }
    }

    if (protectedCancelBtn) {
        protectedCancelBtn.addEventListener('click', () => {
            hideProtectedModal();
            pendingGenerationCallback = null;
        });
    }

    if (protectedSubmitBtn) {
        protectedSubmitBtn.addEventListener('click', verifyProtectedPass);
    }

    if (protectedPassInput) {
        protectedPassInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                verifyProtectedPass();
            }
        });
    }

    let generatedCardsCache = [];

    async function executeGeneration() {
        if (!window.CrucigramaBGCanvas) {
            alert('Error: canvas_cards.js no está cargado.');
            return;
        }

        const built = data.buildInitialWords(currentRaw);
        if (built.words.length < 3) {
            alert('Agrega al menos 3 palabras válidas para generar las tarjetas.');
            if (wordInput) wordInput.focus();
            return;
        }

        const engineResult = engine.generateCrossword(built.words);
        if (!engineResult.placedWords || engineResult.placedWords.length === 0) {
            alert('No se pudo colocar ninguna palabra. Revisa tus palabras.');
            return;
        }

        if (loader) {
            loader.style.display = 'flex';
            loader.classList.remove('hidden');
        }
        if (resultsSection) resultsSection.style.display = 'none';

        try {
            const formatRadio = document.querySelector('input[name="aspectRatio"]:checked');
            const categoryValue = challengeTitleInput ? challengeTitleInput.value.trim() : '';
            const options = {
                creatorName: creatorNameInput ? creatorNameInput.value.trim() || 'Comunidad' : 'Comunidad',
                creatorIg: creatorIgInput ? creatorIgInput.value.trim().replace(/^@+/, '') : '',
                category: categoryValue,
                aspectRatio: formatRadio ? formatRadio.value : '4:5'
            };

            const cards = await window.CrucigramaBGCanvas.generateAllCards(engineResult, options);
            generatedCardsCache = cards;

            if (cardsGrid) {
                cardsGrid.innerHTML = cards.map((card, idx) => `
                    <div class="card-item card-glass">
                        <div class="card-item-header">
                            <span class="card-badge">Tarjeta ${idx + 1}</span>
                            <h4>${escapeHtml(card.title)}</h4>
                        </div>
                        <div class="card-preview-container">
                            <img src="${card.dataUrl}" alt="${escapeHtml(card.title)}" class="card-preview-img" />
                        </div>
                        <div class="card-actions">
                            <button type="button" class="btn-secondary download-single-btn" data-index="${idx}">Descargar PNG</button>
                        </div>
                    </div>
                `).join('');

                // Vincular botones de descarga individual
                cardsGrid.querySelectorAll('.download-single-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const index = Number(e.currentTarget.getAttribute('data-index'));
                        const targetCard = generatedCardsCache[index];
                        if (targetCard) {
                            const link = document.createElement('a');
                            link.href = targetCard.dataUrl;
                            link.download = 'crucigrama_' + (targetCard.id || ('tarjeta_' + (index + 1))) + '.png';
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                        }
                    });
                });
            }

            // Generar plantilla para Instagram (estilo MosaicoJugón: una línea numerada por palabra para anotar respuesta + nick)
            if (instagramTemplateBox) {
                const totalWords = (engineResult.placedWords || []).length;
                const categoryUpper = (options.category && options.category.trim())
                    ? options.category.trim().toUpperCase()
                    : '';
                let templateText = `🧩 ¡NUEVO RETO DE CRUCIGRAMA BG! 🧩\n`;
                if (categoryUpper) templateText += `${categoryUpper}\n`;
                templateText += `\n`;
                for (let i = 1; i <= totalWords; i++) {
                    templateText += `${i}:\n`;
                }
                templateText += `\n📌 Las pistas están incluidas en cada tarjeta del reto.\n`;
                templateText += `\n💡 ¿Cómo responder?\n\n` +
                    `Revisa las pistas y en cada numero debes agregar la palabra que crees que es y tu nick. Copia y pega este mensaje y agrega tu respuesta.`;
                instagramTemplateBox.value = templateText;
            }

            if (regenerateBtn) {
                regenerateBtn.classList.remove('hidden');
                regenerateBtn.disabled = false;
            }

            if (previewSection) {
                previewSection.style.display = 'block';
                previewSection.classList.remove('hidden');
            }

            if (resultsSection) {
                resultsSection.style.display = 'block';
                resultsSection.classList.remove('hidden');
                resultsSection.scrollIntoView({ behavior: 'smooth' });
            }
        } catch (err) {
            console.error(err);
            alert('Error al generar las tarjetas: ' + err.message);
        } finally {
            if (loader) {
                loader.style.display = 'none';
                loader.classList.add('hidden');
            }
        }
    }

    if (generateBtn) {
        generateBtn.addEventListener('click', () => {
            const detected = getProtectedDetectedName();
            if (detected) {
                showProtectedModal(detected, executeGeneration);
            } else {
                executeGeneration();
            }
        });
    }

    if (regenerateBtn) {
        regenerateBtn.addEventListener('click', () => {
            const detected = getProtectedDetectedName();
            if (detected) {
                showProtectedModal(detected, executeGeneration);
            } else {
                executeGeneration();
            }
        });
    }

    if (clearAllBtn) {
        clearAllBtn.addEventListener('click', () => {
            const tieneDatos = currentRaw.length > 0 ||
                (creatorNameInput && creatorNameInput.value.trim()) ||
                (creatorIgInput && creatorIgInput.value.trim()) ||
                (challengeTitleInput && challengeTitleInput.value.trim()) ||
                generatedCardsCache.length > 0;
            if (tieneDatos && !confirm('¿Borrar las palabras, los datos del creador y las tarjetas generadas?')) {
                return;
            }
            currentRaw = [];
            generatedCardsCache = [];
            if (creatorNameInput) creatorNameInput.value = '';
            if (creatorIgInput) creatorIgInput.value = '';
            if (challengeTitleInput) challengeTitleInput.value = '';
            if (wordInput) wordInput.value = '';
            if (clueInput) clueInput.value = '';
            if (cardsGrid) cardsGrid.innerHTML = '';
            if (instagramTemplateBox) instagramTemplateBox.value = '';
            if (regenerateBtn) regenerateBtn.classList.add('hidden');
            if (previewSection) {
                previewSection.classList.add('hidden');
                previewSection.style.display = 'none';
            }
            if (resultsSection) {
                resultsSection.classList.add('hidden');
                resultsSection.style.display = 'none';
            }
            setHint('Todo limpio. Escribe tus palabras para crear un crucigrama desde cero.', false);
            renderAll();
            if (wordInput) wordInput.focus();
        });
    }

    if (downloadAllBtn) {
        downloadAllBtn.addEventListener('click', () => {
            if (!generatedCardsCache.length) return;
            generatedCardsCache.forEach((card, idx) => {
                setTimeout(() => {
                    const link = document.createElement('a');
                    link.href = card.dataUrl;
                    link.download = 'crucigrama_' + (card.id || ('tarjeta_' + (idx + 1))) + '.png';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }, idx * 300);
            });
        });
    }

    if (copyTemplateBtn && instagramTemplateBox) {
        copyTemplateBtn.addEventListener('click', () => {
            instagramTemplateBox.select();
            navigator.clipboard.writeText(instagramTemplateBox.value).then(() => {
                const originalText = copyTemplateBtn.textContent;
                copyTemplateBtn.textContent = '¡Copiado!';
                setTimeout(() => { copyTemplateBtn.textContent = originalText; }, 2000);
            }).catch(() => {
                alert('No se pudo copiar automáticamente. Selecciónalo y cópialo manualmente.');
            });
        });
    }

    setSolutionVisible(true);
    renderAll();
});
